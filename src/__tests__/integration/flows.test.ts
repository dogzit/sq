// @vitest-environment node
//
// Calls the real route handlers against a real Postgres. Skipped unless TEST_DATABASE_URL is set:
//   docker run -d --name sq-test-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55439:5432 postgres:17-alpine
//   DATABASE_URL=postgresql://postgres:test@127.0.0.1:55439/postgres npx prisma migrate deploy
//   TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:55439/postgres npm test
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient, type User } from "@/generated/prisma/client";
import { FEATURES, SOON_ANSWER } from "@/lib/features";
import { LEGAL_VERSION, PARENT_CONSENT } from "@/lib/legal";

const url = process.env.TEST_DATABASE_URL;

const jar = vi.hoisted(() => new Map<string, string>());
// While `gate` is set, cookies() reports each caller and holds it until the gate opens
const hold = vi.hoisted(() => ({ gate: null as Promise<void> | null, arrived: () => {} }));
const mail = vi.hoisted(() => ({
  otp: new Map<string, string>(),
  emergency: [] as string[][],
  notices: [] as { to: string; title: string }[],
  guardian: new Map<string, string>(),
  broken: false,
}));

vi.mock("next/headers", () => ({
  cookies: async () => {
    if (hold.gate) {
      hold.arrived();
      await hold.gate;
    }
    return {
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
      set: (name: string, value: string) => void jar.set(name, value),
      delete: (name: string) => void jar.delete(name),
    };
  },
}));

// Nothing in these tests may leave the machine
vi.mock("@/lib/email", () => ({
  sendOtpEmail: async (to: string, code: string) => {
    if (mail.broken) throw new Error("mail is down");
    mail.otp.set(to, code);
  },
  sendNotificationEmail: async (m: { to: string; title: string }) => void mail.notices.push(m),
  sendGuardianEmail: async (m: { to: string; link: string }) => void mail.guardian.set(m.to, m.link.split("#")[1]),
  sendEmergencyQuestEmail: async (to: string[]) => void mail.emergency.push(to),
}));

// The files live at Cloudinary. The tests only note which ones would be deleted.
const files = vi.hoisted(() => ({ gone: [] as string[], stored: [] as { public_id: string; created_at: string }[] }));
vi.mock("@/lib/cloudinary", () => ({
  default: {
    uploader: { destroy: async (id: string) => void files.gone.push(id) },
    api: { resources: async (o: { resource_type: string }) => ({ resources: o.resource_type === "image" ? files.stored : [] }) },
    utils: { api_sign_request: () => "signature" },
  },
}));

// What would arrive on the phones
const phones = vi.hoisted(() => ({ got: [] as { to: string; title: string; body: string; url: string; ttl?: number }[] }));
vi.mock("web-push", () => ({
  default: {
    setVapidDetails: () => {},
    sendNotification: async (sub: { endpoint: string }, body: string, options: { TTL?: number }) =>
      void phones.got.push({ ...JSON.parse(body), to: sub.endpoint.split("/").pop(), ttl: options.TTL }),
  },
}));

// Work that goes on after an answer. Each test waits for its own, so that the next one never meets it.
const behind = vi.hoisted(() => new Set<Promise<unknown>>());
vi.mock("@/lib/keep-alive", () => ({
  keepAlive: (work: Promise<unknown>) => {
    const safe: Promise<unknown> = work.catch((err) => console.error("[background]", err)).finally(() => behind.delete(safe));
    behind.add(safe);
  },
}));

// No forecast and no AI: quests come from the hand-written pool
vi.mock("@/lib/weather", () => ({ getWeather: async () => null }));

// The calendar must not decide what these tests see: an event runs only while a test says so
const party = vi.hoisted(() => ({ event: null as import("@/lib/events").GameEvent | null }));
vi.mock("@/lib/events", async (original) => {
  const real = await original<typeof import("@/lib/events")>();
  // The week of an event has a boss of its own, so the real weeks are moved far away
  const EVENTS = real.EVENTS.map((e) => ({ ...e, first: "2001-01-01", last: "2001-01-07" }));
  return { ...real, EVENTS, liveEvent: () => party.event, shownEvent: () => party.event };
});

type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;

describe.skipIf(!url)("routes against Postgres", () => {
  let db: PrismaClient;
  let n = 0;
  const HOUR = 3_600_000;
  const fromNow = (ms: number) => new Date(Date.now() + ms);

  beforeAll(async () => {
    // The suite writes and deletes rows, so it only ever runs on this machine
    if (!["localhost", "127.0.0.1"].includes(new URL(url!).hostname)) {
      throw new Error("TEST_DATABASE_URL must point to localhost");
    }
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    (globalThis as unknown as { prisma: PrismaClient }).prisma = db;
    vi.stubEnv("JWT_SECRET", "integration-test-secret-0123456789");
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "ours");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    // The city counts all good deeds there are, and the admins see the oldest reports first.
    // Rows of earlier runs would be in the way.
    await db.report.deleteMany();
    await db.questSubmission.deleteMany();
    await db.pastQuest.deleteMany();
    await db.cityStep.deleteMany();
  });

  beforeEach(() => jar.clear());
  // Parents are not asked at the moment. The tests that need it switch it on for themselves.
  const parentsAsked = PARENT_CONSENT.on;
  afterEach(async () => {
    while (behind.size) await Promise.all(behind);
    PARENT_CONSENT.on = parentsAsked;
  });

  const makeUser = (data: Partial<User> = {}) => {
    const name = `u${Date.now().toString(36)}${n++}`;
    return db.user.create({
      data: {
        email: `${name}@test.local`,
        username: name,
        displayName: name,
        passwordHash: "x",
        emailVerified: true,
        birthDate: new Date("2000-01-01T00:00:00Z"),
        termsVersion: LEGAL_VERSION,
        termsAcceptedAt: new Date(),
        ...data,
      },
    });
  };
  const fresh = (u: { id: string }) => db.user.findUniqueOrThrow({ where: { id: u.id } });

  /** First user is the owner. */
  const makeLobby = async (users: { id: string }[], maxMembers = 10) =>
    db.lobby.create({
      data: {
        name: "Lobby",
        code: `C${n++}${Math.random().toString(36).slice(2, 7)}`.toUpperCase(),
        maxMembers,
        ownerId: users[0].id,
        members: {
          create: users.map((u, i) => ({
            userId: u.id,
            role: i === 0 ? ("OWNER" as const) : ("MEMBER" as const),
            joinedAt: new Date(Date.now() + i * 1000),
          })),
        },
      },
    });

  const makeQuest = (lobbyId: string | null, data: object = {}) =>
    db.quest.create({
      data: {
        title: "Quest",
        description: "d",
        xpReward: 100,
        coinReward: 20,
        lobbyId,
        expiresAt: fromNow(HOUR),
        ...data,
      },
    });

  const befriend = (a: { id: string }, b: { id: string }) =>
    db.friendship.create({ data: { requesterId: a.id, addresseeId: b.id, status: "ACCEPTED" } });

  /** Call a handler signed in as `user`. Sign-in is read before the next call can change it. */
  async function call(
    user: User | null,
    handler: unknown,
    { body, params = {}, query = "" }: { body?: unknown; params?: object; query?: string } = {},
  ) {
    const { createToken } = await import("@/lib/session-token");
    jar.clear();
    if (user) {
      const token = { userId: user.id, username: user.username, sv: user.sessionVersion };
      jar.set("token", await createToken(token));
    }
    const req = new Request(`http://test.local/api${query}`, {
      method: "POST",
      headers: { "x-forwarded-for": `10.0.${n >> 8}.${n++ & 255}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const res = await (handler as Handler)(req, { params: Promise.resolve(params as never) });
    return { status: res.status, data: await res.json().catch(() => null) };
  }

  /** The same request several times at once, all signed in as one user. */
  async function parallel(user: User, times: number, handler: unknown, opts: Parameters<typeof call>[2]) {
    const { createToken } = await import("@/lib/session-token");
    jar.set("token", await createToken({ userId: user.id, username: user.username, sv: user.sessionVersion }));
    // Every request waits at its session check, then all continue together. They start one by one
    // because Vitest returns the real `next/headers` when a mocked module is imported in parallel.
    let open = () => {};
    hold.gate = new Promise<void>((resolve) => (open = resolve));
    const running: Promise<Response>[] = [];
    for (let i = 0; i < times; i++) {
      const arrived = new Promise<void>((resolve) => (hold.arrived = resolve));
      const req = new Request(`http://test.local/api${opts?.query ?? ""}`, { method: "POST", body: JSON.stringify(opts?.body ?? {}) });
      running.push((handler as Handler)(req, { params: Promise.resolve((opts?.params ?? {}) as never) }));
      await arrived;
    }
    hold.gate = null;
    open();
    const results = await Promise.all(running);
    return results.map((r) => r.status).sort();
  }

  /** Things that the shop knows but does not sell. The seed writes them on the real database. */
  const stock = async (values: string[]) => {
    const { SHOP_ITEMS } = await import("@/lib/shop-catalog");
    for (const { name, description, price, itemType, iconEmoji, rarity, value } of SHOP_ITEMS.filter((i) => values.includes(i.value))) {
      await db.shopItem.upsert({ where: { name }, create: { name, description, price, itemType, iconEmoji, rarity, value }, update: { value, price } });
    }
  };
  const bag = async (u: { id: string }) => (await db.userShopItem.findMany({ where: { userId: u.id }, include: { item: true } })).map((p) => p.item.value).sort();

  /** Link of a photo that nobody has sent yet. A photo can be used once. */
  const shot = (kind: "image" | "video" = "image") =>
    `https://res.cloudinary.com/ours/${kind}/upload/v1/sidequest/submissions/t${Date.now().toString(36)}${n++}.${kind === "image" ? "jpg" : "mp4"}`;
  /** Date of birth of someone who turned `age` last month or so. */
  const birthday = (age: number) => {
    const d = new Date(Date.now() - 40 * 24 * HOUR);
    d.setUTCFullYear(d.getUTCFullYear() - age);
    return d.toISOString().slice(0, 10);
  };

  describe("accounts", () => {
    it("signs up with a code, and stops guessing after 5 tries", async () => {
      PARENT_CONSENT.on = true;
      const { POST: register } = await import("@/app/api/auth/register/route");
      const { POST: verify } = await import("@/app/api/auth/otp/verify/route");
      const { getCurrentUser } = await import("@/lib/auth");

      const form = (name: string) => ({
        email: `${name}@Test.local`,
        username: name,
        displayName: name,
        password: "secret123",
        birthDate: "2000-05-01",
        agree: true,
      });
      const a = `sign${Date.now().toString(36)}a`;
      const b = `sign${Date.now().toString(36)}b`;
      expect((await call(null, register, { body: form(a) })).status).toBe(200);
      const code = mail.otp.get(`${a}@test.local`);
      expect((await call(null, verify, { body: { email: `${a}@test.local`, code } })).status).toBe(200);
      expect((await getCurrentUser())?.username).toBe(a);

      // No agreement, too young, or a child without a parent's address
      const refused = async (more: object) => (await call(null, register, { body: { ...form(`${a}x`), ...more } })).status;
      expect(await refused({ agree: false })).toBe(400);
      expect(await refused({ birthDate: birthday(12) })).toBe(400);
      expect(await refused({ birthDate: birthday(15) })).toBe(400);
      expect(await refused({ birthDate: birthday(15), guardianEmail: `${a}X@test.local` })).toBe(400);

      // Without the code nobody can go on, so a broken mail server is told
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      mail.broken = true;
      expect(await refused({})).toBe(503);
      mail.broken = false;
      error.mockRestore();

      await call(null, register, { body: form(b) });
      const right = mail.otp.get(`${b}@test.local`)!;
      const wrong = right === "111111" ? "222222" : "111111";
      for (let i = 0; i < 5; i++) {
        expect((await call(null, verify, { body: { email: `${b}@test.local`, code: wrong } })).status).toBe(401);
      }
      expect((await call(null, verify, { body: { email: `${b}@test.local`, code: right } })).status).toBe(429);
    });

    it("keeps a new player under 18 out until a parent agrees, and out again when they take it back", async () => {
      PARENT_CONSENT.on = true;
      const { POST: register } = await import("@/app/api/auth/register/route");
      const { POST: verify } = await import("@/app/api/auth/otp/verify/route");
      const { POST: answer } = await import("@/app/api/consent/route");
      const { POST: again } = await import("@/app/api/auth/consent/route");
      const { GET: me } = await import("@/app/api/auth/me/route");
      const { GET: quests } = await import("@/app/api/quests/route");
      const name = `kid${Date.now().toString(36)}`;
      const email = `${name}@test.local`;
      const parent = `parent-${name}@test.local`;
      await call(null, register, { body: { email, username: name, displayName: name, password: "secret123", birthDate: birthday(15), guardianEmail: parent, agree: true } });
      await call(null, verify, { body: { email, code: mail.otp.get(email) } });
      const kid = await db.user.findUniqueOrThrow({ where: { email } });
      await vi.waitFor(() => expect(mail.guardian.has(parent)).toBe(true));

      const need = async () => (await call(kid, me)).data.user.need;
      expect(await need()).toBe("guardian");
      expect((await call(kid, quests)).status).toBe(401);

      // A corrected address gets a new link, and the old link stops working
      const old = mail.guardian.get(parent)!;
      expect((await call(kid, again, { body: { agree: true, guardianEmail: parent } })).status).toBe(200);
      const token = mail.guardian.get(parent)!;
      const say = (body: object) => call(null, answer, { body: { token, ...body } });
      expect((await call(null, answer, { body: { token: old, action: "view" } })).status).toBe(404);
      expect((await say({ action: "view" })).data).toMatchObject({ status: "PENDING", child: { username: name } });
      expect(await need()).toBe("guardian"); // opening the page agrees to nothing

      const yes = { action: "grant", name: "Дорж", relation: "Аав", adult: true };
      expect((await say({ ...yes, adult: false })).status).toBe(400);
      expect((await say(yes)).data.status).toBe("GRANTED");
      expect(await need()).toBeNull();
      expect((await call(kid, quests)).status).toBe(200);
      await db.user.update({ where: { id: kid.id }, data: { isProfileComplete: true } });
      const { GET: search } = await import("@/app/api/users/route");
      const classmate = await makeUser({ birthDate: new Date(birthday(14)) });
      await db.guardianConsent.create({ data: { userId: classmate.id, email: parent, tokenHash: `h-${classmate.id}`, status: "GRANTED" } });
      expect((await call(classmate, search, { query: `?q=${name}` })).data.users).toHaveLength(1);
      expect((await call(await makeUser(), search, { query: `?q=${name}` })).data.users).toEqual([]); // an adult
      expect(await db.guardianConsent.findUnique({ where: { userId: kid.id } })).toMatchObject({ guardianName: "Дорж", termsVersion: LEGAL_VERSION });

      expect((await say({ action: "refuse" })).data.status).toBe("REFUSED");
      expect((await call(kid, quests)).status).toBe(401);
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      expect((await call(await makeUser(), profile, { params: { username: name } })).status).toBe(404);
      // After a no, another address does not help
      expect((await call(kid, again, { body: { agree: true, guardianEmail: `other-${parent}` } })).status).toBe(409);
      expect(mail.guardian.has(`other-${parent}`)).toBe(false);
    });

    it("lets a parent delete the account, but only after an answer", async () => {
      const { POST: answer } = await import("@/app/api/consent/route");
      const { askGuardian } = await import("@/lib/consent");
      const kid = await makeUser({ birthDate: new Date(birthday(14)) });
      await makeUser({ isAdmin: true });
      const parent = `del-${kid.username}@test.local`;
      expect(await askGuardian(kid, parent)).toBe("sent");
      const say = (body: object) => call(null, answer, { body: { token: mail.guardian.get(parent), ...body } });
      expect((await say({ action: "delete" })).status).toBe(409);
      await say({ action: "refuse" });
      expect((await say({ action: "delete" })).data).toEqual({ deleted: true });
      expect(await db.user.count({ where: { id: kid.id } })).toBe(0);
      expect((await say({ action: "view" })).status).toBe(404);
    });

    it("opens one family team for a parent who agreed, and shows them nothing else of the child", async () => {
      const { POST: answer } = await import("@/app/api/consent/route");
      const { askGuardian } = await import("@/lib/consent");
      const { POST: join } = await import("@/app/api/lobbies/join/route");
      const { POST: send } = await import("@/app/api/submissions/route");
      const { POST: vote } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const { GET: map } = await import("@/app/api/location/route");
      const { GET: feed } = await import("@/app/api/feed/route");
      const { POST: ask } = await import("@/app/api/friendships/route");
      const { PATCH: reply } = await import("@/app/api/friendships/[id]/route");
      const kid = await makeUser({ birthDate: new Date(birthday(14)) });
      const parent = await makeUser({ birthDate: new Date("1985-03-02") });
      const mail1 = `fam-${kid.username}@test.local`;
      await askGuardian(kid, mail1);
      const say = (body: object) => call(null, answer, { body: { token: mail.guardian.get(mail1), ...body } });
      expect((await say({ action: "family" })).status).toBe(409); // first the consent itself
      await say({ action: "grant", name: "Сарнай", relation: "Ээж", adult: true });

      // The email can be opened twice at the same time
      const codes = await Promise.all([1, 2, 3].map(async () => (await say({ action: "family" })).data.code));
      expect(new Set(codes).size).toBe(1);
      const team = await db.lobby.findFirstOrThrow({ where: { code: codes[0] }, include: { members: true, quests: true } });
      expect(team).toMatchObject({ kind: "FAMILY", ownerId: kid.id });
      expect(team.members.map((m) => m.userId)).toEqual([kid.id]);
      expect(team.quests).toHaveLength(5);
      await vi.waitFor(async () => expect((await db.notification.findMany({ where: { userId: kid.id, type: "family_opened" } })).map((n) => n.body.slice(0, 9))).toEqual(["Ээж чинь "]));

      // Before the parent comes in, the child of somebody else stays out of sight
      const look = async (who: User) => (await call(who, profile, { params: { username: kid.username } })).data;
      expect(await look(parent)).toMatchObject({ limited: true, canAsk: false });
      expect((await call(parent, join, { body: { code: team.code } })).data.lobby.id).toBe(team.id);

      // A photo of another team, and one from home
      const friend = await makeUser({ birthDate: new Date(birthday(14)) });
      await db.guardianConsent.create({ data: { userId: friend.id, email: mail1, tokenHash: `h-${friend.id}`, status: "GRANTED" } });
      await befriend(kid, friend);
      const other = await makeLobby([kid, friend]);
      const post = async (lobbyId: string, voter: User) => {
        const quest = await makeQuest(lobbyId);
        const { submission } = (await call(kid, send, { body: { questId: quest.id, mediaUrl: shot() } })).data;
        expect((await call(voter, vote, { body: { verdict: "APPROVE" }, params: { submissionId: submission.id } })).status).toBe(200);
        return submission as { id: string; vetoDeadline: string };
      };
      const outside = await post(other.id, friend);
      const home = await post(team.id, parent);
      const hours = (s: { vetoDeadline: string }) => Math.round((new Date(s.vetoDeadline).getTime() - Date.now()) / HOUR);
      expect([hours(outside), hours(home)]).toEqual([3, 24]);

      expect(await look(parent)).toMatchObject({ limited: true, canAsk: true, recentSubmissions: [], user: { age: null } });
      const seen = (await look(friend)).recentSubmissions.map((s: { id: string }) => s.id);
      expect(seen).toEqual([outside.id]);
      const news = JSON.stringify((await call(friend, feed)).data);
      expect([news.includes(outside.id), news.includes(home.id)]).toEqual([true, false]);
      expect((await call(parent, map, { query: `?lobbyId=${team.id}` })).status).toBe(403);

      // Friends only when the child wants that too
      expect((await call(parent, ask, { body: { addresseeId: kid.id } })).status).toBeLessThan(300);
      expect((await look(parent)).recentSubmissions).toEqual([]);
      const { id } = await db.friendship.findFirstOrThrow({ where: { requesterId: parent.id } });
      expect((await call(kid, reply, { params: { id }, body: { action: "ACCEPT" } })).status).toBe(200);
      expect((await look(parent)).recentSubmissions.map((s: { id: string }) => s.id)).toEqual([outside.id]);
    });

    it("lets a player under 18 in at once while parents are not asked, and still listens to a parent who says no", async () => {
      PARENT_CONSENT.on = false;
      const { POST: register } = await import("@/app/api/auth/register/route");
      const { POST: verify } = await import("@/app/api/auth/otp/verify/route");
      const { POST: consent } = await import("@/app/api/auth/consent/route");
      const { POST: answer } = await import("@/app/api/consent/route");
      const { GET: me } = await import("@/app/api/auth/me/route");
      const { GET: quests } = await import("@/app/api/quests/route");
      const { askGuardian } = await import("@/lib/consent");
      const need = async (who: User) => (await call(who, me)).data.user.need;
      const team = await makeLobby([await makeUser()]);
      const { code } = await db.lobby.update({ where: { id: team.id }, data: { code: (await import("@/lib/utils")).generateLobbyCode() } });
      const stamp = Date.now().toString(36);

      // The second one has the old form still open and names a parent
      const letters = mail.guardian.size;
      for (const [name, more] of [[`ka${stamp}`, {}], [`kb${stamp}`, { guardianEmail: `kp${stamp}@test.local` }]] as const) {
        const email = `${name}@test.local`;
        expect((await call(null, register, { body: { email, username: name, displayName: name, password: "secret123", birthDate: birthday(15), agree: true, joinCode: code, ...more } })).status).toBe(200);
        expect((await db.pendingSignup.findUniqueOrThrow({ where: { email } })).guardianEmail).toBeNull();
        expect((await call(null, verify, { body: { email, code: mail.otp.get(email) } })).data.lobbyId).toBe(team.id);
        const kid = await db.user.findUniqueOrThrow({ where: { email } });
        expect(await need(kid)).toBeNull();
        expect((await call(kid, quests)).status).toBe(200);
        expect(await db.guardianConsent.count({ where: { userId: kid.id } })).toBe(0);
      }

      // An account that has to agree to the terms names nobody either
      const older = await makeUser({ termsVersion: null, birthDate: null });
      expect((await call(older, consent, { body: { agree: true, birthDate: birthday(16) } })).status).toBe(200);
      expect(await need(older)).toBeNull();
      expect(mail.guardian.size).toBe(letters);

      // A letter from the time before: no answer stops nobody, a no does
      const kid = await makeUser({ birthDate: new Date(birthday(14)) });
      const parent = `kq${stamp}@test.local`;
      expect(await askGuardian(kid, parent)).toBe("sent");
      expect(await need(kid)).toBeNull();
      const say = (action: string) => call(null, answer, { body: { token: mail.guardian.get(parent), action, name: "Дорж", relation: "Аав", adult: true } });
      await say("refuse");
      expect(await need(kid)).toBe("guardian");
      expect((await call(kid, quests)).status).toBe(401);
      expect((await call(kid, consent, { body: { agree: true, guardianEmail: `other-${parent}` } })).status).toBe(409);
      await say("grant");
      expect(await need(kid)).toBeNull();
    });

    it("keeps the team of a link until the player may enter it", async () => {
      PARENT_CONSENT.on = true;
      const { POST: register } = await import("@/app/api/auth/register/route");
      const { POST: verify } = await import("@/app/api/auth/otp/verify/route");
      const { POST: answer } = await import("@/app/api/consent/route");
      const { POST: join } = await import("@/app/api/lobbies/join/route");
      const team = await makeLobby([await makeUser()]);
      const { code } = await db.lobby.update({ where: { id: team.id }, data: { code: (await import("@/lib/utils")).generateLobbyCode() } });
      const isIn = (userId: string) => db.lobbyMember.count({ where: { lobbyId: team.id, userId } });
      const signUp = async (name: string, more: object) => {
        const email = `${name}@test.local`;
        await call(null, register, { body: { email, username: name, displayName: name, password: "secret123", agree: true, joinCode: code.toLowerCase(), ...more } });
        const done = await call(null, verify, { body: { email, code: mail.otp.get(email) } });
        return { ...done.data, user: await db.user.findUniqueOrThrow({ where: { email } }) };
      };
      const stamp = Date.now().toString(36);

      const adult = await signUp(`ja${stamp}`, { birthDate: "2000-05-01" });
      expect(adult.lobbyId).toBe(team.id);
      expect(await isIn(adult.user.id)).toBe(1);
      expect(adult.user.joinCode).toBeNull();

      const parent = `jp${stamp}@test.local`;
      const kid = await signUp(`jk${stamp}`, { birthDate: birthday(15), guardianEmail: parent });
      expect(kid.lobbyId).toBeNull();
      expect(await isIn(kid.user.id)).toBe(0);
      await vi.waitFor(() => expect(mail.guardian.has(parent)).toBe(true));
      await call(null, answer, { body: { token: mail.guardian.get(parent), action: "grant", name: "Дорж", relation: "Аав", adult: true } });
      expect(await isIn(kid.user.id)).toBe(1);

      // An account that has not agreed to the terms yet: the code waits as well
      const old = await makeUser({ termsVersion: null });
      expect((await call(old, join, { body: { code } })).data).toEqual({ waiting: true });
      expect(await isIn(old.id)).toBe(0);
      const { POST: consent } = await import("@/app/api/auth/consent/route");
      await call(old, consent, { body: { agree: true } });
      expect(await isIn(old.id)).toBe(1);
    });

    it("gives a new player and the friend who sent the link the same frame, once, after the first team quest", async () => {
      const { POST: register } = await import("@/app/api/auth/register/route");
      const { POST: verify } = await import("@/app/api/auth/otp/verify/route");
      const { POST: send } = await import("@/app/api/submissions/route");
      const { POST: vote } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const { GET: shop, POST: buy } = await import("@/app/api/shop/route");
      const { INVITE_FRAME, inviteMark } = await import("@/lib/invite-rules");
      const { inviterOf } = await import("@/lib/invites");
      const { generateLobbyCode } = await import("@/lib/utils");
      await stock([INVITE_FRAME]);
      const [owner, inviter, stranger] = [await makeUser(), await makeUser(), await makeUser()];
      const team = await makeLobby([owner, inviter]);
      const { code } = await db.lobby.update({ where: { id: team.id }, data: { code: generateLobbyCode() } });
      const stamp = Date.now().toString(36);
      const signUp = async (name: string, by?: string) => {
        const email = `${name}${stamp}@test.local`;
        await call(null, register, { body: { email, username: `${name}${stamp}`, displayName: name, password: "secret123", agree: true, birthDate: "2000-05-01", joinCode: code, by } });
        await call(null, verify, { body: { email, code: mail.otp.get(email) } });
        return db.user.findUniqueOrThrow({ where: { email } });
      };
      const done = async (who: User, lobbyId: string | null, voters: User[] = [owner, inviter]) => {
        const quest = await makeQuest(lobbyId);
        const { submission } = (await call(who, send, { body: { questId: quest.id, mediaUrl: shot() } })).data;
        if (lobbyId) for (const voter of voters) await call(voter, vote, { body: { verdict: "APPROVE" }, params: { submissionId: submission.id } });
        expect((await db.questSubmission.findUniqueOrThrow({ where: { id: submission.id } })).vetoStatus).toBe("APPROVED");
      };
      const news = async (u: { id: string }) => (await db.notification.findMany({ where: { userId: u.id, type: { startsWith: "invite_" } }, orderBy: { createdAt: "asc" } })).map((x) => [x.type, x.title]);

      // Only a member of a team of friends can be the one who sent the link
      expect(await inviterOf(code, inviteMark(stranger.id))).toBeNull();
      expect((await signUp("nobody", "<script>")).invitedById).toBeNull();
      expect((await signUp("plain")).invitedById).toBeNull();
      for (const kind of ["FAMILY", "CLASSROOM"] as const) {
        await db.lobby.update({ where: { id: team.id }, data: { kind } });
        expect(await inviterOf(code, inviteMark(inviter.id))).toBeNull();
      }
      await db.lobby.update({ where: { id: team.id }, data: { kind: "TEAM" } });

      // It is on the shelf for everybody, and nobody can buy it
      const { items } = (await call(stranger, shop)).data as { items: { id: string; value: string }[] };
      const item = items.find((i) => i.value === INVITE_FRAME)!;
      expect((await call(stranger, buy, { body: { shopItemId: item.id } })).status).toBe(409);

      const friend = await signUp("tuya", inviteMark(inviter.id));
      expect(friend.invitedById).toBe(inviter.id);
      await done(friend, null); // alone, so it does not count yet
      expect([await bag(friend), await bag(inviter)]).toEqual([[], []]);
      await done(friend, team.id);
      await vi.waitFor(async () => expect(await news(inviter)).toEqual([["invite_prize", "🧶 tuya эхний quest-ээ хийлээ"]]));
      expect(await news(friend)).toEqual([["invite_prize", "🧶 «Найзын бугуйвч» чинийх боллоо"]]);
      expect([await bag(friend), await bag(inviter), await bag(owner)]).toEqual([[INVITE_FRAME], [INVITE_FRAME], []]);
      expect((await db.user.findUniqueOrThrow({ where: { id: friend.id } })).invitedById).toBeNull();
      await done(friend, team.id);

      // The second friend gets it too, the inviter has it already
      const second = await signUp("anu", inviteMark(inviter.id));
      await done(second, team.id, [owner, inviter, friend]);
      await vi.waitFor(async () => expect(await news(inviter)).toHaveLength(2));
      expect((await news(inviter))[1]).toEqual(["invite_friend", "🧶 anu эхний quest-ээ хийлээ"]);
      expect([await bag(second), await bag(inviter)]).toEqual([[INVITE_FRAME], [INVITE_FRAME]]);

      // Who sent the link may be gone before the code from the email is typed
      const gone = await makeUser();
      await db.lobbyMember.create({ data: { lobbyId: team.id, userId: gone.id } });
      const email = `late${stamp}@test.local`;
      await call(null, register, { body: { email, username: `late${stamp}`, displayName: "late", password: "secret123", agree: true, birthDate: "2000-05-01", joinCode: code, by: inviteMark(gone.id) } });
      await db.user.delete({ where: { id: gone.id } });
      expect((await call(null, verify, { body: { email, code: mail.otp.get(email) } })).status).toBe(200);
    });

    it("asks older accounts for the terms, and gives children 14 days for the parent", async () => {
      PARENT_CONSENT.on = true;
      const { POST: consent } = await import("@/app/api/auth/consent/route");
      const { GET: quests } = await import("@/app/api/quests/route");
      const before = { termsVersion: null, birthDate: null, createdAt: new Date("2026-01-01T00:00:00Z") };
      const [adult, kid] = [await makeUser(before), await makeUser(before)];
      expect((await call(adult, quests)).status).toBe(401);
      expect((await call(adult, consent, { body: { birthDate: "2000-01-01" } })).status).toBe(400);
      expect((await call(adult, consent, { body: { agree: true, birthDate: "2000-01-01" } })).status).toBe(200);
      expect((await call(adult, quests)).status).toBe(200);

      const parent = `p-${kid.username}@test.local`;
      expect((await call(kid, consent, { body: { agree: true, birthDate: birthday(16) } })).status).toBe(400);
      expect((await call(kid, consent, { body: { agree: true, birthDate: birthday(16), guardianEmail: parent } })).status).toBe(200);
      expect((await call(kid, quests)).status).toBe(200);
      await db.guardianConsent.update({ where: { userId: kid.id }, data: { createdAt: fromNow(-15 * 24 * HOUR) } });
      expect((await call(kid, quests)).status).toBe(401);
      // The birth date is given once
      await call(kid, consent, { body: { agree: true, birthDate: "1990-01-01", guardianEmail: parent } });
      expect((await fresh(kid)).birthDate).toEqual(new Date(`${birthday(16)}T00:00:00Z`));
    });

    it("counts a limit once for every server, and starts again after the window", async () => {
      const { rateLimit } = await import("@/lib/rate-limit");
      const key = `t-${Date.now()}`;
      const all = await Promise.all(Array.from({ length: 10 }, () => rateLimit(key, { maxRequests: 4, windowMs: 400 })));
      expect(all.filter((r) => r.success)).toHaveLength(4);
      expect(await db.rateLimit.count({ where: { key: { contains: key } } })).toBe(0); // only a hash is kept
      await new Promise((r) => setTimeout(r, 450));
      expect(await rateLimit(key, { maxRequests: 4, windowMs: 400 })).toEqual({ success: true, remaining: 3 });
    });

    it("logs other devices out after a password reset", async () => {
      const { POST: forgot } = await import("@/app/api/auth/forgot-password/route");
      const { POST: reset } = await import("@/app/api/auth/reset-password/route");
      const { GET: me } = await import("@/app/api/auth/me/route");
      const user = await makeUser();
      expect((await call(user, me)).data.user.id).toBe(user.id);

      await call(null, forgot, { body: { email: user.email } });
      const code = mail.otp.get(user.email);
      const done = await call(null, reset, { body: { email: user.email, code, newPassword: "newsecret1" } });
      expect(done.status).toBe(200);
      // The new cookie works, the old token does not
      const { getCurrentUser } = await import("@/lib/auth");
      expect((await getCurrentUser())?.id).toBe(user.id);
      expect((await call(user, me)).data?.user ?? null).toBeNull();
    });

    it("pays the birthday gift once a year", async () => {
      const { POST } = await import("@/app/api/user/birthday-reward/route");
      const { mongoliaDateKey } = await import("@/lib/mongolia-time");
      const user = await makeUser({
        isProfileComplete: true,
        birthDate: new Date(`2000-${mongoliaDateKey().slice(5)}T00:00:00Z`),
      });
      await parallel(user, 4, POST, {});
      expect((await fresh(user)).coins).toBe(100);
      await db.notification.deleteMany({ where: { userId: user.id } });
      await call(user, POST);
      expect((await fresh(user)).coins).toBe(100);
    });

    it("pays one daily check-in", async () => {
      const { POST } = await import("@/app/api/checkin/route");
      const user = await makeUser();
      const statuses = await parallel(user, 4, POST, {});
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect(await fresh(user)).toMatchObject({ streak: 1, coins: 15, xp: 8 });
    });
  });

  describe("arriving from Salyut", () => {
    const SECRET = "a-secret-that-only-the-two-apps-know";
    const visit = (path: string, body: unknown) => new Request(`http://localhost${path}`, { method: "POST", body: JSON.stringify(body) });
    beforeEach(() => vi.stubEnv("SALYUT_SECRET", SECRET));
    afterEach(() => vi.stubEnv("SALYUT_SECRET", ""));

    interface Said { sub?: string; email?: string; name?: string; jti?: string; iss?: string; aud?: string; age?: number; secret?: string }
    async function introduction({ sub, email, name = "Сараа", jti = crypto.randomUUID(), iss = "salyut", aud = "sidequest", age = 0, secret = SECRET }: Said) {
      const { SignJWT } = await import("jose");
      const at = Math.floor(Date.now() / 1000) - age;
      return new SignJWT({ email, name, jti, sub }).setProtectedHeader({ alg: "HS256" }).setIssuer(iss).setAudience(aud).setIssuedAt(at).setExpirationTime(at + 600).sign(new TextEncoder().encode(secret));
    }
    async function press(token: unknown) {
      const { POST } = await import("@/app/api/auth/salyut/route");
      return (await (await POST(visit("/api/auth/salyut", { token }))).json()).next as string;
    }
    async function register(body: Record<string, unknown>) {
      const { POST } = await import("@/app/api/auth/salyut/register/route");
      const res = await POST(visit("/api/auth/salyut/register", body));
      return { status: res.status, body: await res.json() };
    }
    const someone = () => {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      return { sub: `salyut-${id}`, email: `${id}@example.com`, username: `s_${id}` };
    };

    it("signs somebody new up with the proven email, and signs them in the next time", async () => {
      jar.clear();
      const { sub, email, username } = someone();
      expect(await press(await introduction({ sub, email: email.toUpperCase() }))).toBe("/register/salyut");
      expect(jar.has("token")).toBe(false);
      expect(await db.user.count({ where: { email } })).toBe(0);

      const made = await register({ username, displayName: "Сараа", birthDate: "2000-05-05", agree: true, email: "other@example.com" });
      expect(made.status).toBe(201);
      const user = await db.user.findUniqueOrThrow({ where: { email } });
      expect(user).toMatchObject({ salyutId: sub, googleId: null, emailVerified: true, termsVersion: LEGAL_VERSION });
      expect(jar.has("salyut-signup")).toBe(false);

      jar.clear();
      // The account over there counts, not the address it has today
      expect(await press(await introduction({ sub, email: `new-${email}` }))).toBe("/dashboard");
      expect(jar.has("token")).toBe(true);
    });

    it("does not open the account of somebody who only has the same address", async () => {
      const { sub, email, username } = someone();
      const old = await db.user.create({ data: { email, username, displayName: "Old", passwordHash: "x", emailVerified: true } });
      jar.clear();
      expect(await press(await introduction({ sub, email }))).toBe("/login");
      expect(jar.size).toBe(0);
      expect((await db.user.findUniqueOrThrow({ where: { id: old.id } })).salyutId).toBeNull();
    });

    it("asks a minor for a parent, and refuses children", async () => {
      PARENT_CONSENT.on = true;
      jar.clear();
      const { sub, email, username } = someone();
      await press(await introduction({ sub, email }));
      const year = new Date().getUTCFullYear();
      expect((await register({ username, displayName: "Бага", birthDate: `${year - 15}-01-01`, agree: true })).status).toBe(400);
      expect((await register({ username, displayName: "Бага", birthDate: `${year - 9}-01-01`, agree: true, guardianEmail: "eej@example.com" })).status).toBe(400);
      expect(await db.user.count({ where: { email } })).toBe(0);
    });

    it("takes an introduction once, and none that is old, foreign or made up", async () => {
      jar.clear();
      const { sub, email } = someone();
      const token = await introduction({ sub, email });
      expect(await press(token)).toBe("/register/salyut");
      jar.clear();
      expect(await press(token)).toBe("/register");
      for (const said of [{ age: 601 }, { iss: "someone" }, { aud: "signup" }, { secret: "another-secret-that-is-long-enough-too" }, { sub: undefined }, { email: "" }]) {
        expect(await press(await introduction({ sub, email, ...said }))).toBe("/register");
      }
      expect(await press("a.b.c")).toBe("/register");
      expect(await press(undefined)).toBe("/register");
      expect(jar.size).toBe(0);
      expect((await register({ username: "nobody_x", displayName: "X", birthDate: "2000-05-05", agree: true })).status).toBe(401);
    });

    it("stays shut without a secret of a decent length", async () => {
      jar.clear();
      const token = await introduction({ ...someone(), secret: "short" });
      vi.stubEnv("SALYUT_SECRET", "short");
      expect(await press(token)).toBe("/register");
    });
  });

  describe("sign-in with Google", () => {
    // What Google says about the person, and what it was asked
    const google = { says: {} as Record<string, unknown>, asked: new URLSearchParams(), got: new URLSearchParams() };
    const APP = "our-app.apps.googleusercontent.com";

    beforeAll(async () => {
      vi.stubEnv("GOOGLE_CLIENT_ID", APP);
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      const { SignJWT, exportJWK, generateKeyPair } = await import("jose");
      const { publicKey, privateKey } = await generateKeyPair("RS256");
      const key = { ...(await exportJWK(publicKey)), kid: "g1", alg: "RS256", use: "sig" };
      vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
        const at = String(input instanceof Request ? input.url : input);
        if (at.endsWith("/certs")) return Response.json({ keys: [key] });
        if (at !== "https://oauth2.googleapis.com/token") throw new Error(`unexpected request to ${at}`);
        google.got = init?.body as URLSearchParams;
        const token = new SignJWT({ nonce: google.asked.get("nonce"), email_verified: true, ...google.says })
          .setProtectedHeader({ alg: "RS256", kid: "g1" })
          .setIssuer("https://accounts.google.com")
          .setAudience((google.says.aud as string) ?? APP)
          .setIssuedAt()
          .setExpirationTime("1h");
        return Response.json({ id_token: await token.sign(privateKey) });
      });
    });
    afterAll(() => {
      vi.unstubAllGlobals();
      vi.stubEnv("GOOGLE_CLIENT_ID", "");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    });

    const visit = (path: string, init: RequestInit = {}) => new Request(`http://test.local${path}`, { ...init, headers: { "x-forwarded-for": `10.1.${n >> 8}.${n++ & 255}` } });
    /** To Google and back in one browser. The answer is the page where the person ends up. */
    async function trip(says: Record<string, unknown>, { query = "", answer = {} as Record<string, string> } = {}) {
      const { GET: leave } = await import("@/app/api/auth/google/route");
      const { GET: comeBack } = await import("@/app/api/auth/google/callback/route");
      const where = (res: Response) => res.headers.get("location")!.replace("http://test.local", "");
      jar.clear();
      const there = where(await leave(visit(`/api/auth/google${query}`)));
      if (!there.startsWith("https://accounts.google.com/")) return there;
      google.asked = new URL(there).searchParams;
      google.says = says;
      const back = new URLSearchParams({ state: google.asked.get("state")!, code: "from-google", ...answer });
      return where(await comeBack(visit(`/api/auth/google/callback?${back}`)));
    }
    async function finish(body: object) {
      const { POST } = await import("@/app/api/auth/google/register/route");
      const res = await POST(visit("/api/auth/google/register", { method: "POST", body: JSON.stringify(body) }));
      return { status: res.status, data: await res.json() };
    }
    const stranger = () => {
      const name = `g${Date.now().toString(36)}${n++}`;
      return { name, sub: `sub-${name}`, email: `${name}@gmail.com`, form: { username: name, displayName: "Тэмүүлэн", birthDate: "2000-05-01", agree: true } };
    };

    it("brings a new player in without a code, and into the team of the link", async () => {
      const { getCurrentUser } = await import("@/lib/auth");
      const { inviteMark } = await import("@/lib/invite-rules");
      const { createHash } = await import("node:crypto");
      const inviter = await makeUser();
      const lobby = await makeLobby([inviter]);
      const code = Array.from({ length: 6 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("");
      await db.lobby.update({ where: { id: lobby.id }, data: { code } });
      const { name, sub, email, form } = stranger();
      const link = `?join=${code}&by=${inviteMark(inviter.id)}`;

      expect(await trip({ sub, email: email.toUpperCase(), given_name: "Тэмүүлэн" }, { query: link })).toBe(`/register/google${link}`);
      // Google gets our secret, and the proof that belongs to this one try
      expect(createHash("sha256").update(google.got.get("code_verifier")!).digest("base64url")).toBe(google.asked.get("code_challenge"));
      expect(google.got.get("client_secret")).toBe("google-secret");
      expect(google.got.get("redirect_uri")).toBe(google.asked.get("redirect_uri"));
      // Nothing is stored and nobody is signed in before the birth date and the terms
      expect(await db.user.count({ where: { email } })).toBe(0);
      expect(await getCurrentUser()).toBeNull();
      expect((await finish({ ...form, agree: false })).status).toBe(400);
      expect((await finish({ ...form, birthDate: birthday(12) })).status).toBe(400);
      expect((await finish({ ...form, username: inviter.username })).data.error).toBe("Хэрэглэгчийн нэр бүртгэлтэй байна");

      // An address in the form changes nothing
      const done = await finish({ ...form, email: inviter.email, joinCode: code, by: inviteMark(inviter.id) });
      expect(done).toMatchObject({ status: 201, data: { lobbyId: lobby.id, user: { username: name, email } } });
      const user = await db.user.findUniqueOrThrow({ where: { email } });
      expect(user).toMatchObject({ googleId: sub, emailVerified: true, termsVersion: LEGAL_VERSION, invitedById: inviter.id });
      expect((await getCurrentUser())?.id).toBe(user.id);
      // The cookie is good for one player
      expect((await finish({ ...form, username: `${name}b` })).status).toBe(401);
    });

    it("asks a parent under 18 as everywhere else", async () => {
      PARENT_CONSENT.on = true;
      const { getSessionUser } = await import("@/lib/auth");
      const { sub, email, form } = stranger();
      const kid = { ...form, birthDate: birthday(15) };
      const parent = `parent-${email}`;
      expect(await trip({ sub, email })).toBe("/register/google");
      expect((await finish(kid)).status).toBe(400);
      expect((await finish({ ...kid, guardianEmail: email })).status).toBe(400);
      expect(await finish({ ...kid, guardianEmail: parent })).toMatchObject({ status: 201, data: { lobbyId: null } });
      await vi.waitFor(() => expect(mail.guardian.has(parent)).toBe(true));
      expect((await getSessionUser())?.need).toBe("guardian");
    });

    it("signs in who already has an account, and knows them again", async () => {
      const { getCurrentUser } = await import("@/lib/auth");
      const { sub, email } = stranger();
      const user = await makeUser({ email });
      expect(await trip({ sub, email }, { query: "?next=/class" })).toBe("/class");
      expect((await getCurrentUser())?.id).toBe(user.id);
      expect(await fresh(user)).toMatchObject({ googleId: sub, passwordHash: "x", sessionVersion: 0 });

      // Only our own pages, and a team first
      for (const next of ["//evil.mn", "/\\evil.mn", "https://evil.mn", "/a:b@evil.mn"]) {
        expect(await trip({ sub, email }, { query: `?next=${encodeURIComponent(next)}` })).toBe("/dashboard");
      }
      expect(await trip({ sub, email }, { query: "?join=ABC234&next=/class" })).toBe("/join/ABC234");

      // The Google account counts, not the address it has today
      expect(await trip({ sub, email: `new-${email}` })).toBe("/dashboard");
      expect(await trip({ sub, email: `${user.username}@yahoo.com` })).toBe("/dashboard");
      expect((await getCurrentUser())?.id).toBe(user.id);
      // Somebody else got the old address later
      expect(await trip({ sub: `${sub}-2`, email })).toBe("/login?google=other");
      expect(await getCurrentUser()).toBeNull();
    });

    it("locks out whoever opened the account with somebody else's address", async () => {
      const { getCurrentUser } = await import("@/lib/auth");
      const { sub, email } = stranger();
      const user = await makeUser({ email, emailVerified: false });
      expect(await trip({ sub, email })).toBe("/dashboard");
      const now = await fresh(user);
      expect(now).toMatchObject({ emailVerified: true, sessionVersion: 1 });
      expect(now.passwordHash).not.toBe("x");
      expect((await getCurrentUser())?.id).toBe(user.id);
    });

    it("trusts nothing that does not fit", async () => {
      const { getCurrentUser } = await import("@/lib/auth");
      const { sub, email } = stranger();
      await makeUser({ email });
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const again = "/login?google=again";
      expect(await trip({ sub, email }, { answer: { state: "of-somebody-else" } })).toBe(again);
      expect(await trip({ sub, email, nonce: "of-another-try" })).toBe(again);
      expect(await trip({ sub, email, aud: "another-app" })).toBe(again);
      expect(await trip({ sub })).toBe(again);
      // A mailbox that Google does not run
      expect(await trip({ sub, email: `${sub}@yahoo.com` })).toBe("/login?google=other");
      expect(await trip({ sub, email, email_verified: false })).toBe("/login?google=other");
      expect(await trip({ sub: `${sub}-s`, email: `${sub}@school.mn`, hd: "school.mn" })).toBe("/register/google");
      // "Cancel" at Google
      expect(await trip({ sub, email }, { answer: { code: "" }, query: "?join=ABC234" })).toBe("/login?join=ABC234");
      expect(await getCurrentUser()).toBeNull();

      vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
      expect(await trip({ sub, email })).toBe(again);
      expect((await finish(stranger().form)).status).toBe(401);
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      error.mockRestore();
    });
  });

  describe("quests and votes", () => {
    const submit = async (user: User, questId: string) => {
      const { POST } = await import("@/app/api/submissions/route");
      return call(user, POST, { body: { questId, mediaUrl: shot(), mediaType: "IMAGE" } });
    };
    const vote = async (user: User, submissionId: string, verdict: string) => {
      const { POST } = await import("@/app/api/submissions/[submissionId]/vote/route");
      return call(user, POST, { body: { verdict }, params: { submissionId } });
    };

    it("pays on approval, takes it back when the vote flips, and closes at the deadline", async () => {
      const [a, b, c] = [await makeUser(), await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b, c]);
      const quest = await makeQuest(lobby.id);
      const sent = await submit(a, quest.id);
      expect(sent.status).toBe(201);
      const id = sent.data.submission.id as string;

      expect((await vote(a, id, "APPROVE")).status).toBe(400); // own submission
      expect((await vote(b, id, "APPROVE")).status).toBe(200);
      const paid = await fresh(a);
      expect(paid).toMatchObject({ xp: 101, coins: 20, level: 2 }); // 1% for the first day of a streak
      expect(await db.lobbyMember.findFirst({ where: { userId: a.id } })).toMatchObject({ xpInLobby: 101 });
      expect((await fresh(b)).coins).toBe(2);

      expect((await vote(b, id, "REJECT")).status).toBe(200);
      expect(await fresh(a)).toMatchObject({ xp: 0, coins: 0, level: 1 });
      expect(await db.lobbyMember.findFirst({ where: { userId: a.id } })).toMatchObject({ xpInLobby: 0 });
      expect((await fresh(b)).coins).toBe(2); // no second coin reward

      await db.questSubmission.update({ where: { id }, data: { vetoDeadline: fromNow(-1000) } });
      expect((await vote(c, id, "APPROVE")).status).toBe(409);
      expect((await fresh(a)).xp).toBe(0);
    });

    it("counts parallel votes once each and pays once", async () => {
      const [a, b] = [await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const { data } = await submit(a, (await makeQuest(lobby.id)).id);
      const { POST } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const statuses = await parallel(b, 5, POST, {
        body: { verdict: "APPROVE" },
        params: { submissionId: data.submission.id },
      });
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(await fresh(a)).toMatchObject({ xp: 101, coins: 20 });
      expect((await fresh(b)).coins).toBe(2);
    });

    it("settles a vote nobody answered at 40%, only once", async () => {
      const [a, b] = [await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const { data } = await submit(a, (await makeQuest(lobby.id)).id);
      await db.questSubmission.update({
        where: { id: data.submission.id },
        data: { vetoDeadline: fromNow(-1000) },
      });
      const { resolveExpiredSubmissions } = await import("@/lib/submissions");
      await Promise.all([1, 2, 3].map(() => resolveExpiredSubmissions({ userId: a.id })));
      expect(await fresh(a)).toMatchObject({ xp: 40, coins: 8 });
    });

    it("approves public quests at once, and refuses strangers and late photos", async () => {
      const [a, stranger] = [await makeUser(), await makeUser()];
      const lobby = await makeLobby([a]);
      const open = await makeQuest(null);
      const sent = await submit(a, open.id);
      expect(sent.data.submission.vetoStatus).toBe("APPROVED");
      expect(await fresh(a)).toMatchObject({ xp: 101, coins: 20 });
      expect((await vote(stranger, sent.data.submission.id, "REJECT")).status).toBe(400);
      expect((await submit(a, open.id)).status).toBe(409);

      const inside = await makeQuest(lobby.id);
      expect((await submit(stranger, inside.id)).status).toBe(403);
      const { GET } = await import("@/app/api/quests/[questId]/route");
      expect((await call(stranger, GET, { params: { questId: inside.id } })).status).toBe(404);

      const late = await makeQuest(null, { expiresAt: fromNow(-1000) });
      expect((await submit(a, late.id)).status).toBe(410);
    });

    it("gives one second try after a no, and none after an admin's no", async () => {
      const { GET } = await import("@/app/api/submissions/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const quest = await makeQuest((await makeLobby([a, b])).id);
      const first = (await submit(a, quest.id)).data.submission;
      const mine = async () => (await call(a, GET, { query: `?questId=${quest.id}` })).data.submissions[0];
      expect((await submit(a, quest.id)).status).toBe(409); // still open
      await vote(b, first.id, "REJECT");
      expect(await mine()).toMatchObject({ vetoStatus: "REJECTED", canRetry: true });

      const second = await submit(a, quest.id);
      expect(second).toMatchObject({ status: 201, data: { pending: true, submission: { id: first.id, vetoStatus: "PENDING", rejectCount: 0, retried: true } } });
      expect(await db.vetoVote.count({ where: { submissionId: first.id } })).toBe(0);
      await vi.waitFor(() => expect(files.gone).toContain(first.mediaUrl.match(/sidequest\/.*(?=\.)/)[0]));
      await vote(b, first.id, "REJECT");
      expect((await mine()).canRetry).toBe(false);
      expect((await submit(a, quest.id)).status).toBe(409);

      const other = await makeQuest(quest.lobbyId);
      const { id } = (await submit(a, other.id)).data.submission;
      await db.questSubmission.update({ where: { id }, data: { vetoStatus: "REJECTED", vetoDeadline: null } });
      expect((await submit(a, other.id)).status).toBe(409);
    });

    it("takes a photo once, and only from our own folder", async () => {
      const { POST } = await import("@/app/api/submissions/route");
      const { PATCH } = await import("@/app/api/submissions/[submissionId]/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const { id: lobbyId } = await makeLobby([a, b]);
      const send = async (user: User, body: object) => call(user, POST, { body: { questId: (await makeQuest(lobbyId)).id, ...body } });
      const used = shot();
      const sent = await send(a, { mediaUrl: used });
      expect(sent.status).toBe(201);
      expect((await send(b, { mediaUrl: used })).status).toBe(400);
      expect((await send(b, { mediaUrl: shot(), extraMediaUrls: [used] })).status).toBe(400);
      expect((await send(b, { mediaUrl: used.replace("/v1/", "/v2/") })).status).toBe(400);
      expect((await send(b, { mediaUrl: used.replace("submissions/", "pfp/x") })).status).toBe(400);
      expect((await send(b, { mediaUrl: used.replace("/ours/", "/theirs/") })).status).toBe(400);
      // The kind of file is read from the link, whatever the browser says
      expect((await send(b, { mediaUrl: shot("video"), mediaType: "IMAGE" })).data.submission.mediaType).toBe("VIDEO");

      const params = { submissionId: sent.data.submission.id };
      const other = (await send(b, { mediaUrl: shot() })).data.submission.mediaUrl;
      expect((await call(a, PATCH, { params, body: { mediaUrl: other } })).status).toBe(400);
      expect((await call(a, PATCH, { params, body: { mediaUrl: used, extraMediaUrls: [shot()] } })).data.mediaChanged).toBe(true);
    });

    it("deletes the files with the photo, but keeps one that a report is about", async () => {
      const { DELETE } = await import("@/app/api/submissions/[submissionId]/route");
      const { POST: report } = await import("@/app/api/reports/route");
      const { PATCH: decide } = await import("@/app/api/admin/reports/route");
      const [a, b, admin] = [await makeUser(), await makeUser(), await makeUser({ isAdmin: true })];
      const lobby = await makeLobby([a, b]);
      const fileOf = (sub: { mediaUrl: string }) => sub.mediaUrl.match(/sidequest\/.*(?=\.)/)![0];
      const plain = (await submit(a, (await makeQuest(lobby.id)).id)).data.submission;
      expect((await call(a, DELETE, { params: { submissionId: plain.id } })).status).toBe(200);
      await vi.waitFor(() => expect(files.gone).toContain(fileOf(plain)));

      const bad = (await submit(a, (await makeQuest(lobby.id)).id)).data.submission;
      expect((await call(b, report, { body: { kind: "SUBMISSION", subjectId: bad.id, reason: "SEXUAL" } })).status).toBe(201);
      await call(a, DELETE, { params: { submissionId: bad.id } });
      await new Promise((r) => setTimeout(r, 100));
      expect(files.gone).not.toContain(fileOf(bad));
      const { id } = await db.report.findFirstOrThrow({ where: { targetId: a.id } });
      expect((await call(admin, decide, { body: { id, action: "DISMISS" } })).status).toBe(200);
      await vi.waitFor(() => expect(files.gone).toContain(fileOf(bad)));
    });

    it("sweeps forgotten files at night, on the live site only", async () => {
      const { sweepMedia } = await import("@/lib/user-media");
      const a = await makeUser();
      const { mediaUrl } = (await submit(a, (await makeQuest(null)).id)).data.submission;
      const shown = mediaUrl.match(/sidequest\/.*(?=\.)/)[0];
      const old = new Date(Date.now() - 48 * HOUR).toISOString();
      const lost = `sidequest/submissions/lost${n++}`;
      files.stored = [
        { public_id: shown, created_at: old },
        { public_id: lost, created_at: old },
        { public_id: "sidequest/submissions/uploading", created_at: new Date().toISOString() },
      ];
      expect(await sweepMedia()).toBe(0);
      vi.stubEnv("VERCEL_ENV", "production");
      expect(await sweepMedia()).toBe(1);
      expect(files.gone).toContain(lost);
      expect(files.gone).not.toContain(shown);

      // A database that knows none of the files is the wrong one
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      files.stored = Array.from({ length: 60 }, (_, i) => ({ public_id: `sidequest/submissions/unknown${i}`, created_at: old }));
      expect(await sweepMedia()).toBe(0);
      expect(files.gone).not.toContain("sidequest/submissions/unknown0");
      error.mockRestore();
      vi.stubEnv("VERCEL_ENV", "");
      files.stored = [];
    });

    it("lets only the owner start an emergency quest, one at a time", async () => {
      const { POST } = await import("@/app/api/quests/emergency/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const body = { lobbyId: (await makeLobby([a, b])).id };
      expect((await call(b, POST, { body })).status).toBe(403);
      expect((await call(a, POST, { body })).status).toBe(201);
      expect((await call(a, POST, { body })).status).toBe(409);
      await vi.waitFor(() => expect(mail.emergency.at(-1)).toEqual([b.email]));
    });
  });

  describe("lobbies", () => {
    it("never goes over the member limit", async () => {
      const { joinLobby } = await import("@/lib/lobbies");
      const lobby = await makeLobby([await makeUser()], 3);
      const users = await Promise.all(Array.from({ length: 5 }, () => makeUser()));
      const results = await Promise.all(users.map((u) => joinLobby(u.id, lobby.id)));
      expect(results.filter((r) => r === "joined")).toHaveLength(2);
      expect(await db.lobbyMember.count({ where: { lobbyId: lobby.id } })).toBe(3);
    });

    it("kicks, hands the lobby over, and closes it with the last member", async () => {
      const { DELETE } = await import("@/app/api/lobbies/[lobbyId]/members/[userId]/route");
      const [a, b, c] = [await makeUser(), await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b, c]);
      const remove = (who: User, target: User) =>
        call(who, DELETE, { params: { lobbyId: lobby.id, userId: target.id } });

      expect((await remove(b, c)).status).toBe(403);
      expect((await remove(a, c)).status).toBe(200);
      expect((await remove(a, a)).status).toBe(200);
      expect(await db.lobby.findUnique({ where: { id: lobby.id } })).toMatchObject({ ownerId: b.id, isActive: true });
      expect((await remove(b, b)).status).toBe(200);
      expect(await db.lobby.findUnique({ where: { id: lobby.id } })).toMatchObject({ isActive: false });
    });

    it("keeps a removed member out until the leader invites them", async () => {
      const { DELETE } = await import("@/app/api/lobbies/[lobbyId]/members/[userId]/route");
      const { POST: join } = await import("@/app/api/lobbies/join/route");
      const { POST: invite, PUT: respond } = await import("@/app/api/lobbies/invite/route");
      const { POST: renew } = await import("@/app/api/lobbies/[lobbyId]/code/route");
      const [a, b, c] = [await makeUser(), await makeUser(), await makeUser()];
      const team = await makeLobby([a, b, c]);
      const { generateLobbyCode } = await import("@/lib/utils");
      const { code } = await db.lobby.update({ where: { id: team.id }, data: { code: generateLobbyCode() } });
      const params = { lobbyId: team.id };
      await call(a, DELETE, { params: { ...params, userId: c.id } });

      expect((await call(c, join, { body: { code } })).status).toBe(403);
      const ask = (who: User) => call(who, invite, { body: { lobbyId: team.id, username: c.username } });
      expect((await ask(b)).status).toBe(403); // a member cannot undo it
      const invited = await ask(a);
      expect(invited.status).toBe(201);
      expect((await call(c, respond, { body: { inviteId: invited.data.invite.id, action: "accept" } })).data.status).toBe("accepted");
      // Leaving by oneself is no removal
      await call(c, DELETE, { params: { ...params, userId: c.id } });
      expect((await call(c, join, { body: { code: code.toLowerCase() } })).status).toBe(200);

      expect((await call(b, renew, { params })).status).toBe(403);
      const fresh = (await call(a, renew, { params })).data.code;
      expect(fresh).not.toBe(code);
      const late = await makeUser();
      expect((await call(late, join, { body: { code } })).status).toBe(404);
      expect((await call(late, join, { body: { code: fresh } })).status).toBe(200);
    });

    it("lets people take back their words, and a leader any message of the team", async () => {
      const { POST: write } = await import("@/app/api/lobbies/[lobbyId]/messages/route");
      const { DELETE: erase } = await import("@/app/api/lobbies/[lobbyId]/messages/[messageId]/route");
      const { POST: comment } = await import("@/app/api/submissions/[submissionId]/comments/route");
      const { DELETE: uncomment } = await import("@/app/api/submissions/[submissionId]/comments/[commentId]/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const [a, b, c, stranger] = [await makeUser(), await makeUser(), await makeUser(), await makeUser()];
      const team = await makeLobby([a, b, c]);
      const say = async (who: User, more: object = {}) => (await call(who, write, { params: { lobbyId: team.id }, body: { body: "үг", ...more } })).data.message.id as string;
      const drop = async (who: User, messageId: string) => (await call(who, erase, { params: { lobbyId: team.id, messageId } })).status;
      const first = await say(b);
      const answer = await say(c, { replyToId: first });
      expect(await drop(stranger, first)).toBe(403);
      expect(await drop(c, first)).toBe(404);
      expect(await drop(b, first)).toBe(200);
      expect(await db.lobbyMessage.findUnique({ where: { id: answer } })).toMatchObject({ replyToId: null });
      expect(await drop(a, answer)).toBe(200);

      const { submission } = (await call(b, submit, { body: { questId: (await makeQuest(team.id)).id, mediaUrl: shot() } })).data;
      const params = { submissionId: submission.id };
      const note = async (who: User) => (await call(who, comment, { params, body: { body: "сэтгэгдэл" } })).data.comment.id as string;
      const gone = async (who: User, commentId: string) => (await call(who, uncomment, { params: { ...params, commentId } })).status;
      const [mine, theirs] = [await note(c), await note(c)];
      expect(await gone(a, mine)).toBe(404);
      expect(await gone(c, mine)).toBe(200);
      expect(await gone(b, theirs)).toBe(200); // it stands under the photo of b
    });

    it("shows positions only after both players cleared the fog", async () => {
      const { GET, POST } = await import("@/app/api/location/route");
      const [a, b, stranger] = [await makeUser(), await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const query = `?lobbyId=${lobby.id}`;
      await call(a, POST, { body: { latitude: 47.9, longitude: 106.9 } });
      await call(b, POST, { body: { latitude: 47.8, longitude: 106.8 } });

      expect((await call(stranger, GET, { query })).status).toBe(403);
      expect((await call(b, GET, { query })).data).toMatchObject({ fogOfWar: true, locations: [] });
      await db.userLocation.update({ where: { userId: b.id }, data: { visibleUntil: fromNow(HOUR) } });
      const seen = async (u: User) => (await call(u, GET, { query })).data.locations.map((l: { userId: string }) => l.userId).sort();
      expect(await seen(b)).toEqual([b.id]);
      await db.userLocation.update({ where: { userId: a.id }, data: { visibleUntil: fromNow(HOUR) } });
      expect(await seen(a)).toEqual([a.id, b.id].sort());
      expect(await seen(b)).toEqual([a.id, b.id].sort());
    });

    it("forgets the place of a phone that went silent, also when the next quest clears the fog", async () => {
      const { GET, POST, DELETE } = await import("@/app/api/location/route");
      const { GET: daily } = await import("@/app/api/cron/safe-mode-daily/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const others = async () => (await call(b, GET, { query: `?lobbyId=${lobby.id}` })).data.locations.filter((l: { userId: string }) => l.userId === a.id);
      const row = () => db.userLocation.findUniqueOrThrow({ where: { userId: a.id } });
      for (const u of [a, b]) await call(u, POST, { body: { latitude: 47.9, longitude: 106.9 } });
      await db.userLocation.updateMany({ where: { userId: { in: [a.id, b.id] } }, data: { visibleUntil: fromNow(HOUR) } });
      expect(await others()).toMatchObject([{ latitude: 47.9, longitude: 106.9 }]);

      // The app was swept away eleven minutes ago, and now the quest of a is approved
      await db.userLocation.update({ where: { userId: a.id }, data: { placeAt: fromNow(-11 * 60_000) } });
      await db.userLocation.update({ where: { userId: a.id }, data: { visibleUntil: fromNow(HOUR) } });
      expect((await row()).sharing).toBe(true);
      expect(await others()).toEqual([]);
      vi.stubEnv("CRON_SECRET", "s");
      expect((await daily(new Request("http://test.local/api/cron", { headers: { authorization: "Bearer s" } }))).status).toBe(200);
      expect(await row()).toMatchObject({ sharing: false, latitude: 0, longitude: 0, placeAt: null });

      // Whoever comes back is there again, and whoever stops is gone at once
      await call(a, POST, { body: { latitude: 47.8, longitude: 106.8 } });
      expect(await others()).toMatchObject([{ latitude: 47.8 }]);
      await call(a, DELETE);
      expect(await others()).toEqual([]);
      expect(await row()).toMatchObject({ latitude: 0, longitude: 0, placeAt: null });
    });
  });

  describe("a school class", () => {
    // The site may keep this door closed. What is behind it must work all the same.
    const door = FEATURES.classes;
    beforeAll(() => void (FEATURES.classes = "open"));
    afterAll(() => void (FEATURES.classes = door));

    const student = async (age = 16) => {
      const u = await makeUser({ birthDate: new Date(birthday(age)) });
      await db.guardianConsent.create({ data: { userId: u.id, email: `p-${u.username}@test.local`, tokenHash: `h-${u.id}`, status: "GRANTED" } });
      return u;
    };
    const school = "1-р сургууль";
    const note = "Утас 99112233";
    const lobbies = () => import("@/app/api/lobbies/route");
    const oneLobby = async () => (await import("@/app/api/lobbies/[lobbyId]/route")).GET;
    const membersRoute = () => import("@/app/api/lobbies/[lobbyId]/members/[userId]/route");
    const news = (userId: string, type: string) => db.notification.count({ where: { userId, type } });

    /** A teacher opens a class and students come in. `checked`: an admin said yes. */
    const openClass = async (students = 0, checked = false) => {
      const teacher = await makeUser();
      const { lobby } = (await call(teacher, (await lobbies()).POST, { body: { name: "10А", classroom: { school, note } } })).data;
      const all = await Promise.all(Array.from({ length: students }, () => student()));
      await db.lobbyMember.createMany({ data: all.map((u) => ({ userId: u.id, lobbyId: lobby.id })) });
      if (checked) await db.lobby.update({ where: { id: lobby.id }, data: { approvedAt: new Date(), checkNote: null, maxMembers: 45 } });
      return { teacher, students: all, id: lobby.id as string, code: lobby.code as string };
    };
    const send = async (user: User, lobbyId: string) => {
      const { POST } = await import("@/app/api/submissions/route");
      const quest = await makeQuest(lobbyId);
      return (await call(user, POST, { body: { questId: quest.id, mediaUrl: shot() } })).data.submission.id as string;
    };
    const vote = async (user: User, submissionId: string, verdict = "APPROVE") => {
      const { POST } = await import("@/app/api/submissions/[submissionId]/vote/route");
      return (await call(user, POST, { body: { verdict }, params: { submissionId } })).status;
    };

    it("cannot be opened while the door is closed, except by an admin who tries it out", async () => {
      const { POST: create } = await lobbies();
      const body = { name: "10А", classroom: { school, note } };
      FEATURES.classes = "soon";
      try {
        const { status, data } = await call(await makeUser(), create, { body });
        expect(status).toBe(403);
        expect(data.error).toBe(SOON_ANSWER);
        expect((await call(await makeUser(), create, { body: { name: "Найзууд" } })).status).toBeLessThan(300);
        expect((await call(await makeUser({ isAdmin: true }), create, { body })).status).toBeLessThan(300);
      } finally {
        FEATURES.classes = "open";
      }
    });

    it("is opened by a grown-up, and grows when an admin has checked it", async () => {
      const { POST: create, GET: list } = await lobbies();
      const { PUT: again } = await import("@/app/api/lobbies/[lobbyId]/classroom/route");
      const { GET: inbox, PUT: decide } = await import("@/app/api/admin/route");
      const admin = await makeUser({ isAdmin: true });
      const form = { name: "10А", classroom: { school, note } };
      expect((await call(await student(), create, { body: form })).status).toBe(403);
      expect((await call(admin, create, { body: { ...form, classroom: { school } } })).status).toBe(400);

      const { teacher, students: [kid], id, code } = await openClass(1);
      expect(await db.lobby.findUnique({ where: { id } })).toMatchObject({ kind: "CLASSROOM", school, checkNote: note, approvedAt: null, maxMembers: 10 });
      expect(await db.quest.count({ where: { lobbyId: id } })).toBe(5);
      await vi.waitFor(async () => expect(await news(admin.id, "class_request")).toBe(1));

      // The code and the way to check the class are not for the students
      const params = { lobbyId: id };
      const seen = async (who: User) => (await call(who, await oneLobby(), { params })).data.lobby;
      expect(await seen(teacher)).toMatchObject({ code, classroom: { asked: true, onTheirWay: 0 } });
      expect(await seen(kid)).toMatchObject({ code: null, classroom: { asked: true, onTheirWay: null } });
      expect((await call(kid, list)).data.lobbies[0]).toMatchObject({ code: null, kind: "CLASSROOM" });
      for (const who of [teacher, kid]) {
        expect(JSON.stringify([await seen(who), (await call(who, list)).data])).not.toContain("99112233");
      }

      // No, with a reason. The teacher asks again.
      const answer = (approve: boolean, more: object = {}) => call(admin, decide, { body: { type: "classroom", id, approve, name: "10А", school, ...more } });
      const waiting = async () => (await call(admin, inbox)).data.inbox.classRequests.find((c: { id: string }) => c.id === id);
      expect(await waiting()).toMatchObject({ checkNote: note, owner: { id: teacher.id, email: teacher.email } });
      expect((await answer(false, { reason: "Утас холбогдсонгүй" })).status).toBe(200);
      expect(await waiting()).toBeUndefined();
      await vi.waitFor(async () => expect(await db.notification.findFirst({ where: { userId: teacher.id, type: "class_rejected" } })).toMatchObject({ body: "Утас холбогдсонгүй" }));
      expect((await call(kid, again, { params, body: { school, note } })).status).toBe(403);
      expect((await call(teacher, again, { params, body: { school, note: "Утас 88112233" } })).status).toBe(200);

      expect((await answer(true, { name: "10А анги", school: "Нэгдүгээр сургууль" })).status).toBe(200);
      expect((await answer(true)).status).toBe(409);
      expect((await call(teacher, again, { params, body: { school, note } })).status).toBe(409);
      expect(await db.lobby.findUnique({ where: { id } })).toMatchObject({ name: "10А анги", school: "Нэгдүгээр сургууль", checkNote: null, maxMembers: 45 });
      expect((await call(admin, inbox)).data.schools).toContain("Нэгдүгээр сургууль");
    });

    it("lets students in by the code and other grown-ups by an invitation only", async () => {
      const { POST: join } = await import("@/app/api/lobbies/join/route");
      const { POST: invite, PUT: respond } = await import("@/app/api/lobbies/invite/route");
      const { teacher, students: [kid], id, code } = await openClass(1);
      const enter = async (who: User) => (await call(who, join, { body: { code } })).status;
      expect(await enter(await student(14))).toBe(200);
      expect(await enter(await makeUser({ birthDate: new Date(birthday(19)) }))).toBe(200);
      const helper = await makeUser({ birthDate: new Date(birthday(25)) });
      expect(await enter(helper)).toBe(403);

      const ask = (who: User) => call(who, invite, { body: { lobbyId: id, username: helper.username } });
      expect((await ask(kid)).status).toBe(403);
      const { invite: sent } = (await ask(teacher)).data;
      expect((await call(helper, respond, { body: { inviteId: sent.id, action: "accept" } })).status).toBe(200);
      expect(await db.lobbyMember.count({ where: { lobbyId: id } })).toBe(5);

      // Who opened the link and is still on the way
      await makeUser({ joinCode: code });
      const { lobby } = (await call(teacher, await oneLobby(), { params: { lobbyId: id } })).data;
      expect(lobby.classroom.onTheirWay).toBe(1);
    });

    it("lets its teacher call back a student who was sent away", async () => {
      const { POST: join } = await import("@/app/api/lobbies/join/route");
      const { POST: invite, PUT: respond } = await import("@/app/api/lobbies/invite/route");
      const { DELETE: remove } = await membersRoute();
      const { teacher, students: [kid, mate], id, code } = await openClass(2);
      const ask = (who: User, whom: User, lobbyId = id) => call(who, invite, { body: { lobbyId, username: whom.username } });
      // A grown-up cannot reach a student who was never here
      expect((await ask(teacher, await student())).status).toBeGreaterThanOrEqual(400);
      expect((await call(teacher, remove, { params: { lobbyId: id, userId: kid.id } })).status).toBe(200);
      expect((await call(kid, join, { body: { code } })).status).toBe(403);
      const { invite: sent } = (await ask(teacher, kid)).data;
      expect((await call(kid, respond, { body: { inviteId: sent.id, action: "accept" } })).status).toBe(200);
      expect(await db.lobbyMember.count({ where: { lobbyId: id, userId: { in: [kid.id, mate.id] } } })).toBe(2);
    });

    it("has no chat and no map, and connects nobody", async () => {
      const chat = await import("@/app/api/lobbies/[lobbyId]/messages/route");
      const { GET: map } = await import("@/app/api/location/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const { circleOf } = await import("@/lib/contact");
      const { teacher, students: [kid, mate], id } = await openClass(2, true);
      const params = { lobbyId: id };
      expect((await call(teacher, chat.POST, { params, body: { body: "Сайн уу" } })).status).toBe(403);
      expect((await call(kid, chat.GET, { params })).status).toBe(403);
      expect((await call(kid, map, { query: `?lobbyId=${id}` })).status).toBe(403);
      expect((await call(teacher, profile, { params: { username: kid.username } })).data).toMatchObject({ limited: true, canAsk: false, user: { age: null, avatarUrl: null } });
      expect(await circleOf(kid.id)).toEqual([]);

      // Two classmates who are friends see each other, but not what happened in the class
      await befriend(kid, mate);
      const photo = await send(kid, id);
      await vote(mate, photo);
      expect(await vote(teacher, photo)).toBe(200);
      expect((await db.questSubmission.findUniqueOrThrow({ where: { id: photo } })).vetoStatus).toBe("APPROVED");
      const shown = async (who: User) => (await call(who, profile, { params: { username: kid.username } })).data.recentSubmissions.length;
      expect([await shown(mate), await shown(kid)]).toEqual([0, 1]);
      const { GET: feed } = await import("@/app/api/feed/route");
      expect(JSON.stringify((await call(mate, feed)).data)).not.toContain(photo);
    });

    it("asks a few classmates about a photo, and three of them are enough", async () => {
      const { students, id } = await openClass(14, true);
      const photo = await send(students[0], id);
      await vi.waitFor(async () => expect(await db.notification.count({ where: { type: "vote_needed", userId: { in: students.map((s) => s.id) } } })).toBeGreaterThanOrEqual(7));
      expect(await db.notification.count({ where: { type: "vote_needed", metadata: { path: ["lobbyId"], equals: id } } })).toBeLessThanOrEqual(8);
      const status = async () => (await db.questSubmission.findUniqueOrThrow({ where: { id: photo } })).vetoStatus;
      for (const judge of students.slice(1, 3)) await vote(judge, photo);
      expect(await status()).toBe("PENDING");
      await vote(students[3], photo);
      expect(await status()).toBe("APPROVED");
    });

    it("lets its teacher take down a photo and a comment, and nobody else", async () => {
      const { DELETE: remove } = await import("@/app/api/submissions/[submissionId]/route");
      const { POST: comment } = await import("@/app/api/submissions/[submissionId]/comments/route");
      const { DELETE: uncomment } = await import("@/app/api/submissions/[submissionId]/comments/[commentId]/route");
      const { POST: roll } = await import("@/app/api/quests/generate/route");
      const { teacher, students: [kid, mate], id } = await openClass(2);
      const submissionId = await send(kid, id);
      const params = { submissionId };
      const { comment: word } = (await call(mate, comment, { params, body: { body: "үг" } })).data;
      expect((await call(teacher, uncomment, { params: { ...params, commentId: word.id } })).status).toBe(200);
      for (const u of [mate, teacher]) await vote(u, submissionId);
      expect((await fresh(kid)).xp).toBeGreaterThan(0);
      expect((await call(mate, remove, { params })).status).toBe(403);
      expect((await call(teacher, remove, { params })).status).toBe(200);
      expect((await fresh(kid)).xp).toBe(0);
      await vi.waitFor(async () => expect(await news(kid.id, "submission_removed")).toBe(1));

      // The leader of a team of friends has no such power
      const friends = await makeLobby([teacher, kid]);
      expect((await call(teacher, remove, { params: { submissionId: await send(kid, friends.id) } })).status).toBe(403);

      expect((await call(kid, roll, { body: { lobbyId: id } })).status).toBe(403);
      expect((await call(teacher, roll, { body: { lobbyId: id } })).status).toBeLessThan(300);
    });

    it("is led by grown-ups only, and closes with the last of them", async () => {
      const { PATCH: lead, DELETE: leave } = await membersRoute();
      const { teacher, students: [kid], id } = await openClass(1);
      const helper = await makeUser();
      await db.lobbyMember.create({ data: { userId: helper.id, lobbyId: id } });
      const name = async (who: User, whom: User, leads = true) => (await call(who, lead, { params: { lobbyId: id, userId: whom.id }, body: { leads } })).status;
      expect(await name(teacher, kid)).toBe(403);
      expect(await name(helper, helper)).toBe(403);
      expect(await name(teacher, helper)).toBe(200);
      const go = async (who: User) => (await call(who, leave, { params: { lobbyId: id, userId: who.id } })).data;
      expect(await go(teacher)).toMatchObject({ closed: false });
      expect(await db.lobby.findUnique({ where: { id } })).toMatchObject({ ownerId: helper.id, isActive: true });
      expect(await go(helper)).toMatchObject({ closed: true });
      expect(await db.lobby.findUnique({ where: { id } })).toMatchObject({ isActive: false });
      expect(await db.lobbyMember.count({ where: { lobbyId: id } })).toBe(0);
      await vi.waitFor(async () => expect(await news(kid.id, "lobby_kicked")).toBe(1));

      // Among friends anybody can help to lead
      const [a, b] = [await student(), await student()];
      const team = await makeLobby([a, b]);
      expect((await call(a, lead, { params: { lobbyId: team.id, userId: b.id }, body: { leads: true } })).status).toBe(200);
      expect(await db.lobbyMember.findFirst({ where: { userId: b.id, lobbyId: team.id } })).toMatchObject({ role: "ADMIN" });
    });

    it("ranks the classes that an admin has checked by how many took part", async () => {
      const { GET } = await import("@/app/api/classes/route");
      const [busy, wide, secret] = [await openClass(3, true), await openClass(3, true), await openClass(3)];
      const done = async (c: typeof busy, who: number, times: number) => {
        for (let i = 0; i < times; i++) {
          const id = await send(c.students[who], c.id);
          await db.questSubmission.update({ where: { id }, data: { vetoStatus: "APPROVED" } });
        }
      };
      await done(busy, 0, 3);
      await done(wide, 0, 1);
      await done(wide, 1, 1);
      await done(secret, 0, 1);
      const { classes } = (await call(busy.students[0], GET)).data;
      const place = (c: typeof busy) => classes.findIndex((r: { id: string }) => r.id === c.id);
      expect(classes[place(wide)]).toMatchObject({ name: "10А", school, people: 2, quests: 2, members: 4, beaten: false });
      expect(place(wide)).toBeLessThan(place(busy));
      expect(place(secret)).toBe(-1);
      expect((await call(null, GET)).status).toBe(401);
    });

    describe("in a contest", () => {
      const at = (day: string, time = "12:00") => new Date(`${day}T${time}:00+08:00`);
      const first = "2027-02-15";
      const last = "2027-02-28";
      const view = async (u: User, now: Date) => (await import("@/lib/contest")).contestFor(u.id, now);
      const morning = async (now: Date) => (await import("@/lib/contest")).contestMorning(now);

      /** A checked class whose people have been there since the autumn */
      const oldClass = async (students: number, name: string, where = school) => {
        const made = await openClass(students, true);
        await db.lobby.update({ where: { id: made.id }, data: { name, school: where } });
        await db.lobbyMember.updateMany({ where: { lobbyId: made.id }, data: { joinedAt: at("2026-10-01") } });
        return made;
      };
      const hit = async (u: User, lobbyId: string | null, when: Date, vetoStatus: "APPROVED" | "REJECTED" | "PENDING" = "APPROVED") => {
        const quest = await makeQuest(lobbyId);
        await db.questSubmission.create({ data: { questId: quest.id, userId: u.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus, createdAt: when } });
      };
      beforeEach(() => db.contest.deleteMany());
      const contest = (...ids: string[]) => db.contest.create({ data: { title: "Тулаан", first, last, classes: { connect: ids.map((id) => ({ id })) } } });
      const prizes = async () => {
        const { PRIZES } = await import("@/lib/contest-rules");
        await stock(Object.values(PRIZES));
        return PRIZES;
      };

      it("is made by an admin, with checked classes that are free in those weeks", async () => {
        const { POST, DELETE, GET } = await import("@/app/api/admin/route");
        const { GET: mine } = await import("@/app/api/contest/route");
        const { mongoliaWeekKey } = await import("@/lib/mongolia-time");
        const admin = await makeUser({ isAdmin: true });
        const [a, b, unchecked] = [await oldClass(1, "10А"), await oldClass(1, "10Б"), await openClass(0)];
        const monday = mongoliaWeekKey(fromNow(8 * 24 * HOUR));
        const make = (data: object = {}, who = admin) => call(who, POST, { body: { type: "contest", title: "Тулаан", first: monday, weeks: 2, classIds: [a.id, b.id], ...data } });

        expect((await make({}, a.teacher)).status).toBe(403);
        expect((await make({ classIds: [a.id] })).status).toBe(400);
        expect((await make({ classIds: [a.id, a.id] })).data.error).toContain("Хоёроос дээш");
        expect((await make({ weeks: 9 })).status).toBe(400);
        expect((await make({ classIds: [a.id, unchecked.id] })).status).toBe(409);
        expect((await make({ first: "2020-01-06" })).status).toBe(409);
        expect((await make({ first: monday.replace(/\d$/, (d) => String((Number(d) + 1) % 10)) })).status).toBe(409);
        expect(await db.contest.count({ where: { classes: { some: { id: a.id } } } })).toBe(0);

        const { status, data } = await make();
        expect(status).toBe(200);
        for (const u of [a.teacher, a.students[0], b.students[0]]) await vi.waitFor(async () => expect(await news(u.id, "contest_new")).toBe(1));
        expect((await make({ title: "Давхар", classIds: [b.id, a.id], weeks: 1 })).data.error).toContain("«Тулаан»");
        expect((await call(admin, GET)).data.contests.find((c: { id: string }) => c.id === data.contest.id)).toMatchObject({ first: monday, classes: [{ name: "10А" }, { name: "10Б" }] });

        expect((await call(null, mine)).status).toBe(401);
        expect((await call(admin, mine)).data.contest).toBeNull();
        const seen = (await call(a.students[0], mine)).data.contest;
        // Both come from one school, so every class is a side
        expect(seen).toMatchObject({ phase: "soon", bySchool: false, me: { className: "10А", student: true, late: false, days: [] } });
        expect(seen.sides.map((s: { name: string; mine: boolean }) => [s.name, s.mine]).sort()).toEqual([["10А", true], ["10Б", false]]);
        // No student is named to the other classes
        expect(JSON.stringify(seen)).not.toContain(b.students[0].username);

        const drop = () => call(admin, DELETE, { body: { type: "contest", id: data.contest.id } });
        expect((await drop()).status).toBe(200);
        expect((await drop()).status).toBe(404);
        expect(await db.lobby.count({ where: { id: { in: [a.id, b.id] } } })).toBe(2);
      });

      it("counts one hit a day of the students who were there when it began", async () => {
        const [a, b] = [await oldClass(3, "10А"), await oldClass(2, "9В", "84-р сургууль")];
        await contest(a.id, b.id);
        const [kid, late, gone] = a.students;
        await db.lobbyMember.updateMany({ where: { lobbyId: a.id, userId: late.id }, data: { joinedAt: at("2027-02-16") } });

        await hit(kid, a.id, at("2027-02-14", "23:59"));
        await hit(kid, a.id, at("2027-02-15", "00:01"));
        await hit(kid, a.id, at("2027-02-15", "18:00"));
        // Half an hour apart, and two days
        await hit(kid, a.id, at("2027-02-17", "23:45"));
        await hit(kid, a.id, at("2027-02-18", "00:15"));
        await hit(kid, a.id, at("2027-02-19"), "REJECTED");
        await hit(kid, a.id, at("2027-02-19"), "PENDING");
        await hit(kid, null, at("2027-02-19"));
        await hit(late, a.id, at("2027-02-18"));
        await hit(a.teacher, a.id, at("2027-02-18"));
        await hit(b.students[0], b.id, at("2027-02-16"));

        const now = at("2027-02-18", "20:00");
        const seen = await view(kid, now);
        expect(seen).toMatchObject({ phase: "live", bySchool: true, maxHp: 14_000, hp: 14_000 - 400, me: { days: [0, 2, 3], hitToday: 1, late: false } });
        // Three hits by a class that counts as twenty
        expect(seen!.sides).toMatchObject([
          { name: school, classes: ["10А"], students: 2, hits: 3, score: 3 / 20, mine: true, winner: false },
          { name: "84-р сургууль", students: 2, hits: 1, mine: false },
        ]);
        expect((await view(late, now))!.me).toMatchObject({ late: true, days: [] });
        expect((await view(a.teacher, now))!.me).toMatchObject({ student: false, late: false, days: [] });

        // Sending quiet students away does not make a class better
        const { DELETE: remove } = await membersRoute();
        expect((await call(a.teacher, remove, { params: { lobbyId: a.id, userId: gone.id } })).status).toBe(200);
        const { start } = (await import("@/lib/events")).eventBounds({ first, last });
        await db.lobbyRemoval.updateMany({ where: { lobbyId: a.id }, data: { createdAt: new Date(start.getTime() + HOUR) } });
        expect((await view(kid, now))!.sides[0]).toMatchObject({ students: 2, hits: 3 });
        expect(await view(gone, now)).toBeNull();
      });

      it("hands out the prizes once, on the morning after", async () => {
        const { title, frame } = await prizes();
        const [a, b] = [await oldClass(10, "10А"), await oldClass(2, "10Б")];
        const { id } = await contest(a.id, b.id);
        const { contestDays } = await import("@/lib/contest-rules");
        const days = contestDays({ first, last });
        for (const day of days) {
          const quest = await makeQuest(a.id);
          await db.questSubmission.createMany({ data: a.students.map((u) => ({ questId: quest.id, userId: u.id, mediaUrl: shot(), mediaType: "IMAGE" as const, vetoStatus: "APPROVED" as const, createdAt: at(day) })) });
        }
        const [three, two] = b.students;
        for (const day of days.slice(0, 3)) await hit(three, b.id, at(day));
        for (const day of days.slice(0, 2)) await hit(two, b.id, at(day));

        // On the first morning everybody hears that it began, and nothing ends before its time
        expect((await morning(at(first, "07:00"))).sort()).toEqual([a, b].flatMap((c) => [c.teacher.id, ...c.students.map((u) => u.id)]).sort());
        expect(await morning(at(last, "20:00"))).toEqual([]);
        expect((await view(two, at("2027-03-01", "00:30")))!.phase).toBe("counting");
        expect(await bag(a.students[0])).toEqual([]);

        const told = await Promise.all([1, 2, 3].map(() => morning(at("2027-03-01", "07:00"))));
        expect(told.map((t) => t.length).sort((x, y) => x - y)).toEqual([0, 0, 14]);
        expect(await morning(at("2027-03-02", "07:00"))).toEqual([]);

        const both = [frame, title].sort();
        expect(await bag(a.students[0])).toEqual(both);
        expect(await bag(a.teacher)).toEqual(both);
        expect(await bag(three)).toEqual([title]);
        expect(await bag(two)).toEqual([]);
        for (const u of [a.students[0], a.teacher, three, two]) expect(await news(u.id, "contest_end")).toBe(1);
        expect(await db.notification.findFirst({ where: { userId: a.students[0].id, type: "contest_end" } })).toMatchObject({ title: expect.stringContaining("10А"), body: expect.stringContaining("«Аварга»") });
        expect(await db.notification.findFirst({ where: { userId: two.id, type: "contest_end" } })).toMatchObject({ body: "10А түрүүллээ. Дүнгээ хараарай" });

        // The table is written down, so nothing that happens later can change it
        await db.lobbyMember.deleteMany({ where: { lobbyId: a.id } });
        const later = await view(three, at("2027-03-10"));
        expect(later).toMatchObject({ phase: "done", hp: 0, me: { days: [0, 1, 2] }, owned: { [title]: expect.any(String) } });
        expect(later!.sides).toMatchObject([{ name: "10А", winner: true, hits: 140, score: 7 }, { name: "10Б", winner: false, mine: true, hits: 5 }]);
        expect(await view(three, at("2027-03-20"))).toBeNull();

        // Nobody can buy them, and somebody who has none does not see them in the shop
        const { GET: shop, POST: buy } = await import("@/app/api/shop/route");
        const item = await db.shopItem.findFirstOrThrow({ where: { value: frame } });
        expect((await call(await makeUser({ coins: 9999 }), buy, { body: { shopItemId: item.id } })).status).toBe(409);
        expect((await call(two, shop)).data.items.some((i: { id: string }) => i.id === item.id)).toBe(false);
        expect(await db.contest.count({ where: { id, finishedAt: { not: null } } })).toBe(1);
      });

      it("has no winner when nobody did anything", async () => {
        await prizes();
        const [a, b] = [await oldClass(1, "10А"), await oldClass(1, "10Б")];
        await contest(a.id, b.id);
        await morning(at("2027-03-01", "07:00"));
        expect((await view(a.students[0], at("2027-03-02")))!.sides.map((s) => s.winner)).toEqual([false, false]);
        expect([...(await bag(a.teacher)), ...(await bag(a.students[0]))]).toEqual([]);
        expect(await db.notification.findFirst({ where: { userId: a.students[0].id, type: "contest_end" } })).toMatchObject({ title: "Тулаан дууслаа", body: "Дүнгээ хараарай" });
      });
    });
  });

  describe("coins", () => {
    const makeItem = (data: object) =>
      db.shopItem.create({
        data: { name: `item${Date.now()}${n++}`, description: "d", price: 50, itemType: "BUFF", value: "1.5", ...data },
      });

    it("sells one item when there is money for one", async () => {
      const { POST } = await import("@/app/api/shop/route");
      const user = await makeUser({ coins: 60 });
      const item = await makeItem({});
      const statuses = await parallel(user, 4, POST, { body: { shopItemId: item.id } });
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect((await fresh(user)).coins).toBe(10);
    });

    it("uses an item once, on people you know only", async () => {
      const { POST } = await import("@/app/api/shop/use/route");
      const [a, friend, stranger] = [await makeUser(), await makeUser(), await makeUser()];
      await befriend(friend, a);
      const item = await makeItem({ itemType: "DEBUFF", value: "0.5" });
      const bought = await db.userShopItem.create({ data: { userId: a.id, shopItemId: item.id } });
      const use = (target: User) => ({ body: { purchaseId: bought.id, targetUserId: target.id } });
      expect((await call(a, POST, use(stranger))).status).toBe(403);
      const statuses = await parallel(a, 3, POST, use(friend));
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect(await db.activeEffect.count({ where: { targetId: friend.id } })).toBe(1);
    });

    it("wears a title that you own, everywhere", async () => {
      const { POST } = await import("@/app/api/shop/equip-title/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const item = await makeItem({ itemType: "TITLE", value: "Салхи" });
      const frame = await makeItem({ itemType: "AVATAR_FRAME", value: "neon-ring" });
      const own = async (shopItemId: string) => (await db.userShopItem.create({ data: { userId: a.id, shopItemId } })).id;
      const purchaseId = await own(item.id);
      expect((await call(b, POST, { body: { purchaseId } })).status).toBe(404);
      expect((await call(a, POST, { body: { purchaseId: await own(frame.id) } })).status).toBe(400);
      expect((await call(a, POST, { body: {} })).status).toBe(404); // a broken request takes nothing off
      await call(a, POST, { body: { purchaseId } });
      expect((await fresh(a)).equippedTitle).toBe("Салхи");
      await call(a, POST, { body: { purchaseId: null } });
      expect((await fresh(a)).equippedTitle).toBeNull();
    });

    it("never wastes an item on somebody who already has a stronger one", async () => {
      const { POST } = await import("@/app/api/shop/use/route");
      const { GET } = await import("@/app/api/shop/route");
      const [a, friend] = [await makeUser(), await makeUser()];
      await befriend(friend, a);
      const use = async (item: object, target: User, by = a) => {
        const { id } = await makeItem(item);
        const bought = await db.userShopItem.create({ data: { userId: by.id, shopItemId: id } });
        const { status } = await call(by, POST, { body: { purchaseId: bought.id, targetUserId: target.id } });
        return { status, used: (await db.userShopItem.findUniqueOrThrow({ where: { id: bought.id } })).used };
      };
      const tea = { itemType: "XP_BOOST", value: "1.15", durationHours: 12 };
      const buuz = { itemType: "XP_BOOST", value: "1.30" };
      expect(await use(tea, a)).toEqual({ status: 201, used: true });
      expect(await use(tea, a)).toEqual({ status: 409, used: false });
      expect(await use(buuz, a)).toEqual({ status: 201, used: true });
      expect(await use(tea, friend)).toEqual({ status: 400, used: false });
      expect(await use({ itemType: "DEBUFF", value: "0.75", durationHours: 6 }, a, friend)).toEqual({ status: 201, used: true });
      expect(await use({ itemType: "DEBUFF", value: "0.5" }, a, friend)).toEqual({ status: 409, used: false });

      const { effects } = (await call(a, GET)).data;
      expect(effects.map((e: { multiplier: number; from: string | null }) => [e.multiplier, e.from])).toEqual([[1.3, null], [1.15, null], [0.75, friend.displayName]]);
      const hours = (new Date(effects[2].expiresAt).getTime() - Date.now()) / HOUR;
      expect(Math.round(hours)).toBe(6);
    });

    it("swaps a team quest for the right kind of dice", async () => {
      const { POST } = await import("@/app/api/quests/[questId]/reroll/route");
      const a = await makeUser();
      const lobby = await makeLobby([a]);
      const golden = await makeItem({ itemType: "QUEST_REROLL", value: "hard" });
      await db.userShopItem.create({ data: { userId: a.id, shopItemId: golden.id } });
      const quest = await makeQuest(lobby.id);
      const roll = (id: string, body: object) => call(a, POST, { params: { questId: id }, body });
      expect((await roll(quest.id, {})).status).toBe(400); // only a golden one in the bag
      const { status, data } = await roll(quest.id, { golden: true });
      expect(status).toBeLessThan(300);
      expect(["HARD", "LEGENDARY"]).toContain(data.quest.difficulty);
      expect((await roll(data.quest.id, { golden: true })).status).toBe(400); // used up
    });

    it("keeps the total of coins the same through a match, and refunds an abandoned one", async () => {
      const { POST: challenge } = await import("@/app/api/games/challenges/route");
      const { PATCH: answer } = await import("@/app/api/games/challenges/[matchId]/route");
      const { POST: move } = await import("@/app/api/games/[matchId]/move/route");
      const { GET: list } = await import("@/app/api/games/route");
      const [a, b] = [await makeUser({ coins: 100 }), await makeUser({ coins: 100 })];
      await befriend(a, b);
      const start = async () => {
        const made = await call(a, challenge, { body: { opponentId: b.id, gameType: "RPS", betAmount: 30 } });
        expect(made.status).toBe(201);
        const params = { matchId: made.data.match.id as string };
        expect((await call(b, answer, { body: { action: "ACCEPT" }, params })).status).toBe(200);
        expect([(await fresh(a)).coins, (await fresh(b)).coins]).toEqual([70, 70]);
        return params;
      };

      const first = await start();
      const waiting = await call(a, move, { body: { move: "ROCK" }, params: first });
      expect(waiting.data).toMatchObject({ ok: true, done: false });
      const end = await call(b, move, { body: { move: "SCISSORS" }, params: first });
      expect(end.data.result).toMatchObject({ winnerId: a.id, payout: 60 });
      expect([(await fresh(a)).coins, (await fresh(b)).coins]).toEqual([130, 70]);

      await db.user.updateMany({ where: { id: { in: [a.id, b.id] } }, data: { coins: 100 } });
      const second = await start();
      await db.gameMatch.update({ where: { id: second.matchId }, data: { startedAt: fromNow(-25 * HOUR) } });
      await parallel(a, 3, list, {});
      expect([(await fresh(a)).coins, (await fresh(b)).coins]).toEqual([100, 100]);

      // The one who made a move wins when the other never answers, and only once
      const third = await start();
      await call(a, move, { body: { move: "ROCK" }, params: third });
      await db.gameMatch.update({ where: { id: third.matchId }, data: { startedAt: fromNow(-25 * HOUR) } });
      await parallel(b, 3, list, {});
      expect([(await fresh(a)).coins, (await fresh(b)).coins]).toEqual([70, 70]); // the last move is still fresh
      await db.gameMatch.update({ where: { id: third.matchId }, data: { lastMoveAt: fromNow(-25 * HOUR) } });
      await parallel(b, 3, list, {});
      expect([(await fresh(a)).coins, (await fresh(b)).coins]).toEqual([130, 70]);
      expect(await db.gameMatch.findUnique({ where: { id: third.matchId } })).toMatchObject({ status: "COMPLETED", winnerId: a.id });
    });

    it("keeps the stake small, and plays pure luck for nothing", async () => {
      const { POST: challenge } = await import("@/app/api/games/challenges/route");
      const { PATCH: answer } = await import("@/app/api/games/challenges/[matchId]/route");
      const { POST: move } = await import("@/app/api/games/[matchId]/move/route");
      const [a, b] = [await makeUser({ coins: 1000 }), await makeUser({ coins: 0 })];
      await befriend(a, b);
      const ask = (gameType: string, betAmount: number) => call(a, challenge, { body: { opponentId: b.id, gameType, betAmount } });
      expect((await ask("TTT", 51)).status).toBe(400);
      expect((await ask("RPS", 4)).status).toBe(400);
      expect((await ask("TTT", 50)).data.error).toMatch(/Өрсөлдөгчид coin/); // allowed, but the friend has none

      const flip = await ask("COIN_FLIP", 500);
      expect(flip.data.match.betAmount).toBe(0);
      const params = { matchId: flip.data.match.id as string };
      expect((await call(b, answer, { body: { action: "ACCEPT" }, params })).status).toBe(200);
      expect((await call(a, move, { body: { move: "HEADS" }, params })).data).toMatchObject({ done: true, result: { payout: 0 } });
      expect([(await fresh(a)).coins, (await fresh(b)).coins]).toEqual([1000, 0]);
    });

    it("pays a trivia answer once and gives the author a coin", async () => {
      const { POST } = await import("@/app/api/trivia/[id]/answer/route");
      const [author, player] = [await makeUser(), await makeUser()];
      const q = await db.triviaQuestion.create({
        data: { question: "?", options: ["a", "b", "c", "d"], correctIndex: 1, creatorId: author.id, status: "APPROVED" },
      });
      const statuses = await parallel(player, 3, POST, { body: { selectedIndex: 1 }, params: { id: q.id } });
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(await fresh(player)).toMatchObject({ coins: 10, xp: 20 });
      expect((await fresh(author)).coins).toBe(1);
    });

    it("asks five questions a day, also those that nobody signed", async () => {
      const { GET } = await import("@/app/api/trivia/route");
      const { POST } = await import("@/app/api/trivia/[id]/answer/route");
      const player = await makeUser();
      const ids: string[] = [];
      for (let i = 0; i < 6; i++) {
        ids.push((await db.triviaQuestion.create({ data: { question: `q${i}`, options: ["a", "b", "c", "d"], correctIndex: 0, status: "APPROVED" } })).id);
      }
      const today = async () => (await call(player, GET)).data;
      expect((await today()).questions).toHaveLength(5);
      const answer = (id: string) => call(player, POST, { body: { selectedIndex: 0 }, params: { id } });
      for (const id of ids.slice(0, 5)) expect((await answer(id)).status).toBe(200);
      expect(await today()).toMatchObject({ questions: [], left: 0 });
      expect((await answer(ids[5])).status).toBe(429);
      await db.userTriviaAnswer.updateMany({ where: { userId: player.id }, data: { answeredAt: fromNow(-25 * HOUR) } });
      expect((await answer(ids[5])).status).toBe(200);
    });
  });

  describe("albums and admin", () => {
    it("builds an album from your own approved photos, each used once", async () => {
      const { GET, POST } = await import("@/app/api/albums/route");
      const { DELETE } = await import("@/app/api/albums/[albumId]/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const quest = await makeQuest(null);
      const sent = await call(a, submit, { body: { questId: quest.id, mediaUrl: shot() } });
      const body = { title: " Зун ", submissionIds: [sent.data.submission.id] };

      expect((await call(b, POST, { body })).status).toBe(400);
      const made = await call(a, POST, { body });
      expect(made.data.album).toMatchObject({ title: "Зун", coverUrl: sent.data.submission.mediaUrl });
      expect((await call(a, POST, { body })).status).toBe(400);
      const params = { albumId: made.data.album.id };
      expect((await call(b, DELETE, { params })).status).toBe(404);
      expect((await call(a, DELETE, { params })).status).toBe(200);
      expect((await call(a, GET)).data.albums).toEqual([]);
    });

    it("keeps players out of the admin API and deletes a busy account cleanly", async () => {
      const { DELETE, GET, PUT } = await import("@/app/api/admin/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const { POST: vote } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const admin = await makeUser({ isAdmin: true });
      const [a, b] = [await makeUser(), await makeUser()];
      expect((await call(a, GET)).status).toBe(403);
      expect((await call(admin, GET)).status).toBe(200);

      const lobby = await makeLobby([a, b]);
      const quest = await makeQuest(lobby.id);
      const sent = await call(a, submit, { body: { questId: quest.id, mediaUrl: shot() } });
      await call(b, vote, { body: { verdict: "APPROVE" }, params: { submissionId: sent.data.submission.id } });

      const edit = await call(admin, PUT, { body: { type: "user", id: b.id, xp: 300 } });
      const { calculateLevel } = await import("@/lib/utils");
      expect(edit.data.updated).toMatchObject({ xp: 300, level: calculateLevel(300) });
      expect((await call(admin, PUT, { body: { type: "user", id: b.id, xp: -5 } })).status).toBe(400);

      expect((await call(admin, DELETE, { body: { type: "user", id: a.id } })).status).toBe(200);
      expect(await db.user.findUnique({ where: { id: a.id } })).toBeNull();
      expect(await db.lobby.findUnique({ where: { id: lobby.id } })).toMatchObject({ ownerId: b.id });
      expect((await call(admin, DELETE, { body: { type: "lobby", id: lobby.id } })).status).toBe(200);
    });

    it("tells an admin how each team is doing, in numbers only, and nobody else", async () => {
      const { GET: list } = await import("@/app/api/admin/lobbies/route");
      const { GET: read } = await import("@/app/api/admin/lobbies/[lobbyId]/route");
      const { mongoliaWeekKey, weekBounds } = await import("@/lib/mongolia-time");
      const DAY = 24 * HOUR;
      const admin = await makeUser({ isAdmin: true });
      const [a, b, c, gone] = [await makeUser(), await makeUser(), await makeUser(), await makeUser()];
      const team = await makeLobby([a, b, c]);
      const params = { lobbyId: team.id };

      expect((await call(null, list)).status).toBe(401);
      expect((await call(a, list)).status).toBe(403);
      expect((await call(null, read, { params })).status).toBe(401);
      expect((await call(a, read, { params })).status).toBe(403);
      expect((await call(admin, read, { params: { lobbyId: "nobody" } })).status).toBe(404);

      const send = async (user: { id: string }, vetoStatus: "APPROVED" | "PENDING" | "REJECTED", at: Date, more: object = {}) => {
        const quest = await makeQuest(team.id, { pillar: "KIND", minutes: 30, createdAt: at });
        return db.questSubmission.create({ data: { userId: user.id, questId: quest.id, mediaUrl: shot(), vetoStatus, createdAt: at, ...more } });
      };
      const ago = (days: number) => fromNow(-days * DAY);
      const looked = await send(a, "APPROVED", ago(0.001), { approveCount: 1 });
      await db.vetoVote.create({ data: { voterId: c.id, submissionId: looked.id, verdict: "APPROVE" } });
      await send(a, "APPROVED", ago(6.9));
      await send(a, "APPROVED", ago(7.1));
      await send(b, "PENDING", ago(1));
      await send(c, "REJECTED", ago(1));
      // Somebody who left. What they did stays with the team, but they do not count as a member who does something
      await send(gone, "APPROVED", ago(2));
      await db.lobbyMessage.create({ data: { lobbyId: team.id, userId: a.id, body: "a word of the chat" } });

      const all = (await call(admin, list)).data;
      const line = all.teams.find((t: { id: string }) => t.id === team.id);
      expect(line).toMatchObject({ members: 3, maxMembers: 10, doers: 2, done: 3, before: 1, total: 4, waiting: 1, health: "GOOD", checked: true });
      expect(all.inTeams).toBeGreaterThanOrEqual(3);
      expect(all.without).toBeGreaterThanOrEqual(1);

      const { data: full } = await call(admin, read, { params });
      // Two ways to count, one by the database and one by hand, have to agree
      for (const key of ["name", "leader", "doers", "done", "before", "total", "waiting", "health"]) expect(full[key]).toEqual(line[key]);
      expect(full.weeks.map((w: { week: string }) => w.week)).toEqual(all.weeks);
      expect(full.weeks.map((w: { quests: number }) => w.quests)).toEqual(line.weeks);
      expect(full.weeks.at(-1).boss).toEqual(line.boss);
      expect(full).toMatchObject({ minutes: 120, byFriends: 1, refused: 1, byLeavers: 1, chats: 1, pillars: { KIND: 4, MOVE: 0 }, photoAt: looked.createdAt.getTime() });
      expect(full.members.map((m: { id: string; done: number; total: number; votes: number; role: string }) => [m.id, m.done, m.total, m.votes, m.role])).toEqual([
        [a.id, 2, 3, 0, "OWNER"],
        ...[b, c].sort((x, y) => y.lastActiveAt.getTime() - x.lastActiveAt.getTime()).map((u) => [u.id, 0, 0, u.id === c.id ? 1 : 0, "MEMBER"]),
      ]);
      expect(full.quests[0]).toMatchObject({ done: 1, waiting: 0, pillar: "KIND" });

      // The words of a chat, photos, addresses and birthdays stay where they are
      const said = JSON.stringify([all, full]);
      for (const secret of ["a word of the chat", looked.mediaUrl, a.email, "birthDate", "avatarUrl", "phone"]) expect(said).not.toContain(secret);

      // A week of the game begins on Monday in Mongolia, which is still Sunday in the database
      const { start } = weekBounds(mongoliaWeekKey(ago(21)));
      await send(b, "APPROVED", new Date(start.getTime() - 60_000));
      await send(b, "APPROVED", new Date(start.getTime() + 60_000));
      const weeksOf = async () => (await call(admin, list)).data.teams.find((t: { id: string }) => t.id === team.id).weeks;
      const byHand = (await call(admin, read, { params })).data.weeks;
      expect(byHand.filter((w: { quests: number; week: string }) => w.quests && w.week <= mongoliaWeekKey(ago(21))).map((w: { quests: number }) => w.quests)).toEqual([1, 1]);
      expect(await weeksOf()).toEqual(byHand.map((w: { quests: number }) => w.quests));
    });
  });

  describe("the weekly boss", () => {
    it("falls to approved lobby quests, and pays each fighter once", async () => {
      const { GET, POST } = await import("@/app/api/boss/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const { POST: vote } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const [a, b, stranger] = [await makeUser(), await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const body = { lobbyId: lobby.id };
      const battle = async () => (await call(a, GET, { query: `?lobbyId=${lobby.id}` })).data.battle;
      expect(await battle()).toMatchObject({ hp: 600, maxHp: 600, defeated: false });

      // A public quest pays its player but does not hurt the boss
      await call(a, submit, { body: { questId: (await makeQuest(null)).id, mediaUrl: shot() } });
      for (let i = 0; i < 2; i++) {
        const quest = await makeQuest(lobby.id, { xpReward: 300 });
        const sent = await call(a, submit, { body: { questId: quest.id, mediaUrl: shot() } });
        expect(await battle()).toMatchObject({ hp: 600 - i * 300 });
        expect((await call(a, POST, { body })).status).toBe(400); // still standing
        await call(b, vote, { body: { verdict: "APPROVE" }, params: { submissionId: sent.data.submission.id } });
      }
      expect(await battle()).toMatchObject({ hp: 0, defeated: true, myDamage: 600, canClaim: true });

      const before = await fresh(a);
      const statuses = await parallel(a, 4, POST, { body });
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(await fresh(a)).toMatchObject({ xp: before.xp + 60, coins: before.coins + 60 });
      expect((await call(b, POST, { body })).status).toBe(400); // no damage, no reward
      expect((await call(stranger, POST, { body })).status).toBe(403);
      expect((await call(stranger, GET, { query: `?lobbyId=${lobby.id}` })).status).toBe(403);
    });

    it("counts who was there on Monday, and pays last week's reward late", async () => {
      const { GET, POST } = await import("@/app/api/boss/route");
      const { mongoliaWeekKey, weekBounds } = await import("@/lib/mongolia-time");
      const { start } = weekBounds(mongoliaWeekKey(new Date()));
      const lastWeek = mongoliaWeekKey(new Date(start.getTime() - HOUR));
      const users = await Promise.all([1, 2, 3, 4].map(() => makeUser()));
      const lobby = await makeLobby(users);
      const battle = async () => (await call(users[0], GET, { query: `?lobbyId=${lobby.id}` })).data.battle;
      await db.lobbyMember.updateMany({ where: { lobbyId: lobby.id }, data: { joinedAt: fromNow(-30 * 24 * HOUR) } });
      expect((await battle()).maxHp).toBe(1200);
      await db.lobbyMember.updateMany({ where: { lobbyId: lobby.id, userId: { not: users[0].id } }, data: { joinedAt: new Date() } });
      expect(await battle()).toMatchObject({ maxHp: 600, unclaimed: null });

      const quest = await makeQuest(lobby.id, { xpReward: 700 });
      await db.questSubmission.create({
        data: { questId: quest.id, userId: users[0].id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", vetoDeadline: new Date(), createdAt: new Date(start.getTime() - 24 * HOUR) },
      });
      expect((await battle()).unclaimed).toMatchObject({ week: lastWeek });
      const body = { lobbyId: lobby.id, week: lastWeek };
      const statuses = await parallel(users[0], 3, POST, { body });
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(await fresh(users[0])).toMatchObject({ xp: 60, coins: 60 });
      expect((await battle()).unclaimed).toBeNull();
      expect((await call(users[0], POST, { body: { lobbyId: lobby.id, week: "2020-01-06" } })).status).toBe(400);
    });
  });

  describe("an event", () => {
    const setUp = async () => {
      const { EVENTS } = await import("@/lib/events");
      const { mongoliaDateKey } = await import("@/lib/mongolia-time");
      party.event = { ...EVENTS[0], first: mongoliaDateKey(), last: mongoliaDateKey(fromNow(6 * 24 * HOUR)) };
      await stock(party.event.rewards.map((r) => r.value));
      return party.event;
    };
    afterEach(() => void (party.event = null));
    const board = async (u: User) => (await call(u, (await import("@/app/api/quests/route")).GET)).data.quests.filter((q: { eventId: string | null }) => q.eventId);
    const page = async (u: User) => (await call(u, (await import("@/app/api/event/route")).GET)).data;
    const send = async (u: User, questId: string) => call(u, (await import("@/app/api/submissions/route")).POST, { body: { questId, mediaUrl: shot() } });

    it("brings every team its five quests once, and somebody in two teams sees five", async () => {
      const event = await setUp();
      const [a, b] = [await makeUser(), await makeUser()];
      const [one, two] = [await makeLobby([a, b]), await makeLobby([a])];
      const { GET } = await import("@/app/api/quests/route");
      expect(await parallel(a, 4, GET, {})).toEqual([200, 200, 200, 200]);
      expect(await db.quest.count({ where: { eventId: event.id, lobbyId: { in: [one.id, two.id] } } })).toBe(10);
      expect((await board(a)).map((q: { ideaId: string }) => q.ideaId).sort()).toEqual(event.quests.map((q) => q.key).sort());

      // They are on top of the five daily quests, and no dice can swap them
      const { fillDailyQuests } = await import("@/lib/quests");
      expect(await fillDailyQuests(one.id, { ai: false })).toBe(5);
      const { POST: reroll } = await import("@/app/api/quests/[questId]/reroll/route");
      expect((await call(a, reroll, { params: { questId: (await board(b))[0].id }, body: {} })).data.error).toMatch(/Event/);

      party.event = null;
      expect((await page(a)).event).toBeNull();
    });

    it("gives the frame for three and the title for five, once, and never for coins", async () => {
      const event = await setUp();
      const [frame, title] = event.rewards.map((r) => r.value);
      await db.quest.deleteMany({ where: { eventId: event.id, lobbyId: null } });
      const { GET: shop, POST: buy } = await import("@/app/api/shop/route");
      const a = await makeUser({ coins: 100 });
      const mine = await board(a);
      expect(mine).toHaveLength(5);
      const { rewardFor } = await import("@/lib/ai-quest");
      for (const q of mine) expect(q).toMatchObject({ lobbyId: null, xpReward: Math.round(rewardFor(q.difficulty, q.minutes).xp / 2) });

      const item = await db.shopItem.findFirstOrThrow({ where: { value: frame } });
      const onShelf = async () => (await call(a, shop)).data.items.some((i: { id: string }) => i.id === item.id);
      expect(await onShelf()).toBe(true);
      expect((await call(a, buy, { body: { shopItemId: item.id } })).status).toBe(409);
      expect(await bag(a)).toEqual([]);

      for (const q of mine.slice(0, 2)) expect((await send(a, q.id)).status).toBe(201);
      expect(await page(a)).toMatchObject({ event: event.id, done: 2, owned: {} });
      await send(a, mine[2].id);
      await vi.waitFor(async () => expect(await bag(a)).toEqual([frame]));
      expect(await page(a)).toMatchObject({ done: 3, owned: { [frame]: expect.any(String) } });
      for (const q of mine.slice(3)) await send(a, q.id);
      await vi.waitFor(async () => expect(await bag(a)).toEqual([frame, title].sort()));
      const { grantEventRewards } = await import("@/lib/event-quests");
      await Promise.all([1, 2, 3].map(() => grantEventRewards(a.id, event)));
      expect(await bag(a)).toHaveLength(2);
      await vi.waitFor(async () => expect(await db.notification.count({ where: { userId: a.id, type: "event_reward" } })).toBe(2));

      // Afterwards only those who won it still see it
      party.event = null;
      expect(await onShelf()).toBe(true);
      expect((await call(await makeUser(), shop)).data.items.some((i: { id: string }) => i.id === item.id)).toBe(false);
    });

    it("counts one idea once, even when it was done with two teams", async () => {
      const event = await setUp();
      const [a, b] = [await makeUser(), await makeUser()];
      const teams = [await makeLobby([a, b]), await makeLobby([a, b])];
      await board(a);
      const { POST: vote } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const { key } = event.quests[0];
      for (const team of teams) {
        const { submission } = (await send(a, `${event.id}-${key}-${team.id}`)).data;
        expect((await page(a)).quests.find((q: { key: string }) => q.key === key).status).toMatch(/PENDING|APPROVED/);
        await call(b, vote, { params: { submissionId: submission.id }, body: { verdict: "APPROVE" } });
      }
      expect(await page(a)).toMatchObject({ done: 1, owned: {} });
    });

    it("tells everybody on the first morning, and calls once more on the last evening", async () => {
      const event = await setUp();
      const { remindMorning, remindEvening } = await import("@/lib/reminders");
      vi.stubEnv("VAPID_PUBLIC_KEY", "k");
      vi.stubEnv("VAPID_PRIVATE_KEY", "k");
      await db.rateLimit.deleteMany();
      Object.assign(event, { first: "2026-12-28", last: "2027-01-03" });
      const at = (time: string) => new Date(`${time}:00+08:00`);
      const player = async (data: Partial<User> = {}) => {
        const u = await makeUser({ lastActiveAt: at("2026-12-26T12:00"), ...data });
        await db.pushSubscription.create({ data: { userId: u.id, endpoint: `https://push.test/${u.id}`, p256dh: "k", auth: "k" } });
        return u;
      };
      const [busy, idle, away, quiet] = [await player(), await player(), await player({ lastActiveAt: at("2026-09-01T12:00") }), await player({ reminders: false })];
      const to = (u: User) => phones.got.filter((p) => p.to === u.id).map((p) => [p.title, p.url]);

      phones.got = [];
      await remindMorning(at("2026-12-28T10:05"));
      await remindMorning(at("2026-12-28T10:40"));
      for (const u of [busy, idle, away]) expect(to(u)).toEqual([["🎄 Шинэ жил 2027 эхэллээ", "/event"]]);
      expect(to(quiet)).toEqual([]);
      for (const u of [busy, idle, away, quiet]) expect(await db.notification.count({ where: { userId: u.id, type: "event_start" } })).toBe(1);

      // Two done: the frame needs one more
      const { ensureEventQuests } = await import("@/lib/event-quests");
      await ensureEventQuests(event, []);
      for (const { key } of event.quests.slice(0, 2)) {
        await db.questSubmission.create({ data: { questId: `${event.id}-${key}-all`, userId: busy.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED" } });
      }
      phones.got = [];
      await remindEvening(at("2027-01-02T20:05"));
      expect(to(busy)).toEqual([]);
      await remindEvening(at("2027-01-03T20:05"));
      expect(to(busy)).toEqual([["🎄 Дахиад 1 quest хийвэл чинийх", "/event"]]);
      for (const u of [idle, away, quiet]) expect(to(u)).toEqual([]);
      vi.stubEnv("VAPID_PUBLIC_KEY", "");
      vi.stubEnv("VAPID_PRIVATE_KEY", "");
    });
  });

  describe("the city of lights", () => {
    const TITLE = "Гэрэл асаагч";
    const FRAME = "city-lights";
    beforeEach(async () => {
      await db.cityStep.deleteMany();
      await stock([TITLE, FRAME]);
    });
    afterEach(() => db.pastQuest.deleteMany({ where: { title: "city" } }));

    const view = async (u: User) => (await call(u, (await import("@/app/api/city/route")).GET)).data as { total: number; people: number; mine: number[]; owned: Record<string, string> };
    /** So many quests of an earlier season */
    const deeds = (u: User, count: number, data: object = {}) =>
      db.pastQuest.createMany({
        data: Array.from({ length: count }, () => ({
          id: `city${n++}`, season: 1, userId: u.id, title: "city", pillar: "KIND" as const, minutes: 10, status: "APPROVED" as const,
          mediaType: "IMAGE" as const, mediaUrl: "x", approveCount: 1, rejectCount: 0, xpAwarded: 0, doneAt: fromNow(-300 * 24 * HOUR + n), ...data,
        })),
      });
    /** A public quest needs no votes: it is approved with the photo */
    const help = async (u: User, pillar = "KIND") => {
      const quest = await makeQuest(null, { pillar });
      expect((await call(u, (await import("@/app/api/submissions/route")).POST, { body: { questId: quest.id, mediaUrl: shot() } })).status).toBe(201);
      return quest;
    };
    const news = (u: User, type: string) => db.notification.findMany({ where: { userId: u.id, type }, orderBy: { createdAt: "asc" } });

    it("lights a window for every approved good deed of any season, and shows nobody else's", async () => {
      const [a, b] = [await makeUser(), await makeUser()];
      const { total: before } = await view(a);
      await deeds(a, 1);
      await deeds(b, 2);
      await deeds(a, 1, { pillar: "MOVE" });
      await deeds(a, 1, { status: "REJECTED" });
      expect((await view(a)).total).toBe(before + 3);

      const quest = await help(a);
      await help(a, "MOVE");
      const now = await view(a);
      expect(now.total).toBe(before + 4);
      // The newest deed is the newest window
      expect(now.mine).toEqual([expect.any(Number), before + 3]);
      expect((await view(b)).mine).toHaveLength(2);
      expect(JSON.stringify(now)).not.toMatch(new RegExp([b.id, b.username, a.id].join("|")));

      await vi.waitFor(async () => expect(await news(a, "submission_approved")).toHaveLength(2));
      const [kind, move] = await news(a, "submission_approved");
      expect(kind.body).toContain("Гэрэлт хотод чиний цонх аслаа");
      expect(kind.metadata).toMatchObject({ window: true });
      expect(move.body).not.toContain("цонх");

      // A photo that an admin turns down later was no good deed
      const { PUT } = await import("@/app/api/admin/submissions/route");
      const sub = await db.questSubmission.findFirstOrThrow({ where: { questId: quest.id } });
      expect((await call(await makeUser({ isAdmin: true }), PUT, { body: { id: sub.id, vetoStatus: "REJECTED" } })).status).toBe(200);
      expect((await view(a)).total).toBe(before + 3);
    });

    it("celebrates a step once with everybody who lit a window, and whoever comes later still gets the title", async () => {
      vi.stubEnv("VAPID_PUBLIC_KEY", "k");
      vi.stubEnv("VAPID_PRIVATE_KEY", "k");
      const [a, b, late, idle] = [await makeUser(), await makeUser(), await makeUser(), await makeUser()];
      for (const u of [a, idle]) await db.pushSubscription.create({ data: { userId: u.id, endpoint: `https://push.test/${u.id}`, p256dh: "k", auth: "k" } });
      await deeds(b, 1);
      await deeds(a, 99 - (await view(a)).total);
      phones.got = [];

      await help(b);
      await vi.waitFor(() => expect(phones.got.filter((p) => p.to === a.id && p.url === "/city")).toHaveLength(1));
      expect(await db.cityStep.findMany({ select: { at: true } })).toEqual([{ at: 100 }]);
      for (const u of [a, b]) {
        expect(await bag(u)).toEqual([TITLE]);
        expect(await news(u, "city_step")).toMatchObject([{ title: "💡 100 цонх аслаа!", body: "Гэр хороолол гэрэлтэж байна. «Гэрэл асаагч» цол чинийх боллоо. Одоо зүүгээрэй!" }]);
      }
      expect(phones.got.some((p) => p.to === idle.id)).toBe(false);
      expect(await db.notification.count({ where: { userId: idle.id } })).toBe(0);
      expect((await view(a)).owned).toEqual({ [TITLE]: expect.any(String) });

      await help(late);
      await help(a);
      await vi.waitFor(async () => expect(await news(late, "city_prize")).toMatchObject([{ title: "💡 Гэрэл асаагч чинийх боллоо" }]));
      expect(await bag(late)).toEqual([TITLE]);
      expect([await news(a, "city_step"), await news(a, "city_prize"), await news(late, "city_step")].map((x) => x.length)).toEqual([1, 0, 0]);
      vi.stubEnv("VAPID_PUBLIC_KEY", "");
      vi.stubEnv("VAPID_PRIVATE_KEY", "");
    });

    it("gives the frame for five windows when the whole city is lit, once, also in one and the same second", async () => {
      const { cityGrew } = await import("@/lib/city");
      const [five, four, many] = [await makeUser(), await makeUser(), await makeUser()];
      await deeds(five, 5);
      await deeds(four, 4);
      await deeds(many, 1000 - (await view(many)).total);

      await Promise.all([five, four, many, five].map((u) => cityGrew(u.id)));
      expect(await db.cityStep.count()).toBe(4);
      for (const u of [five, many]) {
        expect(await bag(u)).toEqual([FRAME, TITLE]);
        const titles = (await news(u, "city_step")).map((x) => x.title);
        expect(titles).toHaveLength(4);
        expect(new Set(titles)).toEqual(new Set(["💡 100 цонх аслаа!", "💡 250 цонх аслаа!", "💡 500 цонх аслаа!", "🎆 Хот бүхэлдээ гэрэлтлээ!"]));
      }
      expect(await bag(four)).toEqual([TITLE]);

      await help(four);
      await vi.waitFor(async () => expect(await bag(four)).toEqual([FRAME, TITLE]));
      expect((await view(four)).total).toBe(1001);
    });
  });

  describe("weekly cards and the photo wall", () => {
    const done = async (u: User, lobbyId: string | null, quest: object = {}, data: object = {}) => {
      const q = await makeQuest(lobbyId, quest);
      return db.questSubmission.create({ data: { questId: q.id, userId: u.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", ...data } });
    };

    it("adds up the weeks of a team and of a person, and names nobody", async () => {
      const { GET: recap } = await import("@/app/api/recap/route");
      const { mongoliaWeekKey, weekBounds } = await import("@/lib/mongolia-time");
      const [a, b] = [await makeUser(), await makeUser()];
      const team = await makeLobby([a, b]);
      const week = mongoliaWeekKey();
      const before = new Date(weekBounds(week).start.getTime() - 48 * HOUR);

      await done(a, team.id, { pillar: "KIND", minutes: 40, xpReward: 100 });
      await done(b, team.id, { pillar: "KIND", minutes: 50, xpReward: 100 });
      await done(a, null, { pillar: "MOVE", minutes: 10, forUserId: a.id });
      await done(a, team.id, { minutes: 500 }, { vetoStatus: "PENDING" });
      await done(b, team.id, { minutes: 30, xpReward: 2000 }, { createdAt: before });
      await done(b, team.id, {}, { createdAt: new Date(before.getTime() - 60 * 24 * HOUR) }); // too long ago

      const { data } = await call(a, recap);
      const boss = { id: expect.any(String), name: expect.any(String), says: expect.any(String) };
      expect(data.teams).toEqual([
        {
          id: team.id,
          name: "Lobby",
          weeks: [
            { week, quests: 2, minutes: 90, people: 2, pillars: { KIND: 2 }, boss: { ...boss, beaten: false } },
            { week: mongoliaWeekKey(before), quests: 1, minutes: 30, people: 1, pillars: {}, boss: { ...boss, beaten: true } },
          ],
        },
      ]);
      expect(data.me).toEqual([{ week, quests: 2, minutes: 50, people: 1, pillars: { KIND: 1, MOVE: 1 }, boss: { ...boss, beaten: false } }]);
      for (const secret of [a.username, b.username, team.code, "cloudinary"]) expect(JSON.stringify(data)).not.toContain(secret);
      expect((await call(await makeUser(), recap)).data).toEqual({ me: [], teams: [] });
    });

    it("shows the photos of the team to the team only, and never those of a bad day or of a date", async () => {
      const { GET: photos } = await import("@/app/api/recap/photos/route");
      const [a, friend, blocked, banned, left] = [await makeUser(), await makeUser(), await makeUser(), await makeUser(), await makeUser()];
      const team = await makeLobby([a, friend, blocked, banned, left]);
      const [mine, theirs] = [await done(a, team.id, { title: "🥟 Бууз" }), await done(friend, team.id)];
      for (const u of [blocked, banned, left]) await done(u, team.id);
      await db.block.create({ data: { blockerId: blocked.id, blockedId: a.id } });
      await db.user.update({ where: { id: banned.id }, data: { suspendedAt: new Date() } });
      await db.lobbyMember.deleteMany({ where: { userId: left.id } });
      const open = await done(a, null);
      await done(a, null, { forUserId: a.id });
      await done(a, null, { pairId: "somebody" });

      const wall = async (query: string) => {
        const { status, data } = await call(a, photos, { query });
        return { status, ids: data.photos?.map((p: { id: string; mine: boolean }) => [p.id, p.mine]) };
      };
      expect((await wall(`?team=${team.id}`)).ids).toEqual([[mine.id, true], [theirs.id, false]]);
      expect((await wall("")).ids).toEqual([[mine.id, true], [open.id, true]]);
      expect((await wall("?month=2025-01")).ids).toEqual([]);
      expect((await wall("?month=2025-13")).status).toBe(400);
      expect((await call(left, photos, { query: `?team=${team.id}` })).status).toBe(403);
    });
  });

  describe("the town somebody lives in", () => {
    it("is chosen from the list, shapes the day of the team, and stays private", async () => {
      const { PUT: choose } = await import("@/app/api/user/town/route");
      const { GET: me } = await import("@/app/api/auth/me/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const { POST: complete } = await import("@/app/api/user/complete-profile/route");
      const { lobbyBrief, fillDailyQuests } = await import("@/lib/quests");
      const [a, b] = [await makeUser(), await makeUser()];
      await befriend(a, b);
      const team = await makeLobby([a, b]);
      expect((await call(a, me)).data.user.town).toBeNull();
      for (const town of ["Уханы", "toString", null, 5]) expect((await call(a, choose, { body: { town } })).status).toBe(400);
      expect((await call(a, choose, { body: { town: "khovd" } })).status).toBe(200);
      expect((await call(a, me)).data.user.town).toBe("khovd");
      expect((await lobbyBrief(team.id)).towns!.sort()).toEqual(["khovd", null]);
      expect(await fillDailyQuests(team.id, { ai: false })).toBe(5);

      const seen = await call(b, profile, { params: { username: a.username } });
      expect(seen.status).toBe(200);
      expect(JSON.stringify(seen.data)).not.toMatch(/town|khovd/);

      // The profile form sends it too, and an old app that does not know it changes nothing
      const body = { interests: ["Кино", "Кофе"], bio: "" };
      expect((await call(a, complete, { body: { ...body, town: "atlantis" } })).status).toBe(400);
      expect((await call(a, complete, { body })).status).toBe(200);
      expect((await fresh(a))!.town).toBe("khovd");
      expect((await call(a, complete, { body: { ...body, town: "darkhan" } })).status).toBe(200);
      expect((await fresh(a))!.town).toBe("darkhan");
    });

    it("gives both of a pair the same cards", async () => {
      const { GET } = await import("@/app/api/pair/route");
      const [a, b] = [await makeUser({ birthDate: new Date(birthday(20)), town: "murun" }), await makeUser({ birthDate: new Date(birthday(20)) })];
      await db.pair.create({ data: { askerId: a.id, partnerId: b.id, startedAt: new Date() } });
      const [one, two] = [(await call(a, GET)).data.pair, (await call(b, GET)).data.pair];
      expect(one.capital).toBe(false);
      expect(one.deck).toEqual(two.deck);
      expect(one.deck).not.toContain("bridge-wish");
      await db.user.update({ where: { id: a.id }, data: { town: "ulaanbaatar" } });
      expect((await call(b, GET)).data.pair).toMatchObject({ capital: true, deck: expect.arrayContaining(["bridge-wish"]) });
    });
  });

  describe("certificates", () => {
    const route = () => import("@/app/api/certificates/route");
    const done = async (u: User, times: number) => {
      for (let i = 0; i < times; i++) {
        const quest = await makeQuest(null, { pillar: "KIND", minutes: 30 });
        await db.questSubmission.create({ data: { questId: quest.id, userId: u.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", approveCount: 1, vetoDeadline: new Date() } });
      }
    };

    it("are made from five quests on, and keep their numbers for everybody who has the code", async () => {
      const { GET: list, POST: make } = await route();
      const { findCertificate } = await import("@/lib/certificate");
      const { deleteOwnAccount } = await import("@/lib/admin-delete");
      const [me, other] = [await makeUser(), await makeUser()];
      await done(me, 4);
      const empty = (await call(me, list)).data;
      const season = ((await db.seasonResult.aggregate({ _max: { season: true } }))._max.season ?? 0) + 1;
      expect(empty).toEqual({ seasons: [], running: season, missing: 1, name: null });
      expect((await call(me, make, { body: { season, name: "Туяа" } })).status).toBe(409);

      await done(me, 1);
      expect((await call(me, list)).data).toMatchObject({ seasons: [{ season, running: true, made: null, facts: { quests: 5, minutes: 150, approvals: 5, pillars: { KIND: [5, 150] } } }], missing: 0 });
      for (const name of ["<b>x</b>", "Т", "   ", undefined]) expect((await call(me, make, { body: { season, name } })).status).toBe(400);
      expect((await call(other, make, { body: { season, name: "Туяа" } })).status).toBe(409);

      const { certificate: first } = (await call(me, make, { body: { season, name: "  Болор-Эрдэнэ \n Мөнхбаяр " } })).data;
      expect(first).toMatchObject({ name: "Болор-Эрдэнэ Мөнхбаяр", quests: 5 });
      expect(first.code).toMatch(/^[A-Z2-9]{10}$/);
      // The same words give the same paper, another name another one
      expect((await call(me, make, { body: { season, name: "Болор-Эрдэнэ Мөнхбаяр" } })).data.certificate.code).toBe(first.code);
      expect((await call(me, list)).data.seasons[0].made.code).toBe(first.code);
      const { certificate: second } = (await call(me, make, { body: { season, name: "Bolor-Erdene" } })).data;
      expect(second.code).not.toBe(first.code);

      // One more quest: the paper on the wall stays as it is, and a new one can be made
      await done(me, 1);
      expect((await call(me, list)).data).toMatchObject({ seasons: [{ made: null, facts: { quests: 6 } }], name: "Bolor-Erdene" });
      const checked = await findCertificate(first.code.toLowerCase());
      expect(checked).toEqual(first);
      expect(JSON.stringify(checked)).not.toContain(me.id);
      expect(await findCertificate("AAAAAAAAAA")).toBeNull();
      expect(await findCertificate("' OR 1=1")).toBeNull();

      expect(await deleteOwnAccount(me.id)).toBe(true);
      expect([await findCertificate(first.code), await findCertificate(second.code)]).toEqual([null, null]);
    });
  });

  describe("a new season", () => {
    it("starts from zero without teams, and keeps what people did", async () => {
      const { previewSeason, startNewSeason } = await import("@/lib/season");
      const { getImpact } = await import("@/lib/impact");
      const { GET: history } = await import("@/app/api/seasons/route");
      const a = await makeUser({ xp: 900, coins: 77, level: 4, streak: 6, lastStreakDate: new Date(), equippedFrameValue: "neon-ring", pushupTotalReps: 40 });
      const b = await makeUser({ xp: 5 });
      await befriend(a, b);
      const lobby = await makeLobby([a, b]);
      const quest = await makeQuest(lobby.id, { title: "Ууланд гарах", pillar: "KIND", minutes: 45 });
      const done = await db.questSubmission.create({
        data: { questId: quest.id, userId: a.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", approveCount: 1, vetoDeadline: new Date(), xpAwarded: 100 },
      });
      await db.questTemplate.create({ data: { title: "t", description: "d", xpReward: 10, creatorId: a.id, status: "APPROVED", approvedQuestId: quest.id } });
      await db.vetoVote.create({ data: { submissionId: done.id, voterId: b.id, verdict: "APPROVE" } });
      const buy = async (price: number) => {
        const { id } = await db.shopItem.create({ data: { name: `season${price}${Date.now()}`, description: "d", price, itemType: "TITLE", value: "x" } });
        return (await db.userShopItem.create({ data: { userId: a.id, shopItemId: id } })).id;
      };
      const [won, bought] = [await buy(0), await buy(100)];
      const busy = await makeUser();
      for (let i = 0; i < 5; i++) {
        const { id: questId } = await makeQuest(null, { pillar: "MOVE", minutes: 20 });
        await db.questSubmission.create({ data: { questId, userId: busy.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", vetoDeadline: new Date() } });
      }
      const before = await getImpact();
      const { GET: city } = await import("@/app/api/city/route");
      const lights = (await call(a, city)).data;
      expect(lights.mine).toHaveLength(1);
      const plan = await previewSeason(db);

      const report = await startNewSeason(db);
      expect(report).toEqual(plan);
      expect(await db.pastQuest.findUnique({ where: { id: done.id } })).toMatchObject({ season: plan.season, title: "Ууланд гарах", teamName: "Lobby", status: "APPROVED" });
      expect(await fresh(a)).toMatchObject({ xp: 0, coins: 0, level: 1, streak: 0, lastStreakDate: null, equippedFrameValue: null, pushupTotalReps: 0, passwordHash: a.passwordHash });
      expect([await db.lobby.count(), await db.quest.count(), await db.questSubmission.count(), await db.userShopItem.count({ where: { id: bought } })]).toEqual([0, 0, 0, 0]);
      expect(await db.userShopItem.count({ where: { id: won } })).toBe(1); // nobody can win it again
      expect(await db.friendship.count({ where: { requesterId: a.id } })).toBe(1);

      // The public numbers do not fall because the game started again. The season that ended got its last day, and a new one began.
      const { staying, ...after } = await getImpact();
      expect({ ...after, staying: null }).toEqual({ ...before, staying: null });
      const ended = before.staying.at(-1)!;
      expect(staying.slice(-2)).toEqual([{ ...ended, to: before.updatedAt }, { season: ended.season + 1, people: 0, stayed: null, ready: null, from: before.updatedAt, to: null }]);
      expect((await call(a, city)).data).toEqual(lights);

      const mine = (await call(a, history)).data;
      expect(mine.seasons).toMatchObject([{ season: plan.season, xp: 900, coins: 77, level: 4, streak: 6, quests: 1 }]);
      expect(mine.quests).toMatchObject([{ title: "Ууланд гарах" }]);
      // Who did enough for a certificate hears about it, and gets it for the season that ended
      const told = (u: { id: string }) => db.notification.findMany({ where: { userId: u.id }, select: { type: true, body: true } });
      expect(await told(busy)).toEqual([{ type: "season_end", body: "Чи 5 quest хийсэн. Нэртэй гэрчилгээ чинь бэлэн." }]);
      expect(await told(a)).toEqual([]);
      const { GET: papers, POST: make } = await import("@/app/api/certificates/route");
      expect((await call(busy, papers)).data).toMatchObject({ seasons: [{ season: plan.season, running: false, facts: { quests: 5, minutes: 100 } }], missing: 5 });
      const { certificate } = (await call(busy, make, { body: { season: plan.season, name: "Бат" } })).data;
      expect((await startNewSeason(db)).season).toBe(plan.season + 1);
      expect(await db.certificate.count({ where: { code: certificate.code } })).toBe(1);
    });
  });

  describe("Plus, passes and payments", () => {
    /** A pretend QPay. Nothing goes to the network. */
    const qpay = { invoices: 0, paid: new Map<string, number>(), down: false };
    const turnOn = () => {
      vi.stubEnv("QPAY_USERNAME", "u");
      vi.stubEnv("QPAY_PASSWORD", "p");
      vi.stubEnv("QPAY_INVOICE_CODE", "CODE");
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.test");
      vi.stubEnv("PAYMENTS_FROM", "2026-01-01");
      vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
        if (qpay.down) return Response.json({}, { status: 500 });
        if (url.endsWith("/v2/auth/token")) return Response.json({ access_token: "t", expires_in: 3600 });
        const body = JSON.parse(String(init.body));
        if (url.endsWith("/v2/invoice")) {
          return Response.json({ invoice_id: `inv-${Date.now()}-${qpay.invoices++}`, qr_image: "iVBO", urls: [{ name: "Bank", link: "bank://x" }] });
        }
        const amount = qpay.paid.get(body.object_id);
        return Response.json({ count: amount ? 1 : 0, rows: amount ? [{ payment_status: "PAID", payment_amount: amount }] : [] });
      });
    };
    afterEach(() => {
      vi.unstubAllGlobals();
      for (const key of ["QPAY_USERNAME", "QPAY_PASSWORD", "QPAY_INVOICE_CODE", "NEXT_PUBLIC_APP_URL", "PAYMENTS_FROM"]) vi.stubEnv(key, "");
      qpay.down = false;
    });
    const buy = async (user: User, body: object) => call(user, (await import("@/app/api/payments/route")).POST, { body });
    const daysLeft = (until: Date | null) => (until ? (until.getTime() - Date.now()) / (24 * HOUR) : 0);

    it("writes one personal quest, for one person, that pays nothing", async () => {
      const { POST } = await import("@/app/api/quests/personal/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const { GET: one } = await import("@/app/api/quests/[questId]/route");
      const { GET: feed } = await import("@/app/api/feed/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const [a, friend] = [await makeUser(), await makeUser()];
      await befriend(a, friend);
      expect((await call(a, POST, { body: { minutes: 11, mood: "LOW" } })).status).toBe(400);
      expect((await call(a, POST, { body: { minutes: 10, mood: "toString" } })).status).toBe(400);

      const statuses = await parallel(a, 3, POST, { body: { minutes: 10, mood: "LOW" } });
      expect(statuses).toEqual([201, 409, 409]);
      const quest = await db.quest.findFirstOrThrow({ where: { forUserId: a.id } });
      expect(quest).toMatchObject({ xpReward: 0, coinReward: 0, lobbyId: null });
      expect(quest.minutes).toBeLessThanOrEqual(10);

      const body = { questId: quest.id, mediaUrl: shot() };
      expect((await call(friend, one, { params: { questId: quest.id } })).status).toBe(404);
      expect((await call(friend, submit, { body })).status).not.toBe(201);
      expect((await call(a, submit, { body })).status).toBe(201);
      expect(await fresh(a)).toMatchObject({ xp: 0, coins: 0, streak: 1 });

      // The photo stays with its owner
      const seen = (await call(friend, feed)).data.events.filter((e: { kind: string }) => e.kind === "submission");
      expect(seen).toEqual([]);
      expect((await call(friend, profile, { params: { username: a.username } })).data.recentSubmissions).toEqual([]);
      expect((await call(a, profile, { params: { username: a.username } })).data.recentSubmissions).toHaveLength(1);
    });

    it("sells nothing while payments are off, and leaves the extras open", async () => {
      const { PUT } = await import("@/app/api/lobbies/[lobbyId]/party/route");
      const { GET } = await import("@/app/api/plus/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const params = { lobbyId: lobby.id };
      expect((await buy(a, { product: "PLUS_30" })).status).toBe(503);
      expect((await call(a, PUT, { params, body: { bossLook: "monday", questTheme: "food" } })).status).toBe(200);
      expect((await call(b, PUT, { params, body: { bossLook: null } })).status).toBe(403);
      expect((await call(a, PUT, { params, body: { bossLook: "Бат" } })).status).toBe(400);
      expect((await call(b, GET)).data).toMatchObject({ paymentsOn: false, plus: { active: true }, lobbies: [{ bossLook: "monday", canManage: false }] });
    });

    it("hands over a paid order once, and only when QPay confirms the full price", async () => {
      turnOn();
      const { GET: look } = await import("@/app/api/payments/[paymentId]/route");
      const { GET: callback } = await import("@/app/api/payments/callback/route");
      const { settlePayment } = await import("@/lib/plus");
      const [a, b] = [await makeUser(), await makeUser()];
      const order = await buy(a, { product: "PLUS_30", amount: 1 });
      expect(order.status).toBe(201);
      expect(order.data.payment).toMatchObject({ amount: 4900, banks: [{ link: "bank://x" }] });
      const id = order.data.payment.id as string;
      const { invoiceId } = await db.payment.findUniqueOrThrow({ where: { id } });

      // A made-up callback and a part of the price change nothing
      await call(null, callback, { query: `?payment=${id}` });
      qpay.paid.set(invoiceId!, 100);
      expect((await call(a, look, { params: { paymentId: id } })).data.status).toBe("PENDING");
      expect((await fresh(a)).plusUntil).toBeNull();
      expect((await call(b, look, { params: { paymentId: id } })).status).toBe(404);

      qpay.paid.set(invoiceId!, 4900);
      expect(await Promise.all([1, 2, 3, 4].map(() => settlePayment(id)))).toEqual(["PAID", "PAID", "PAID", "PAID"]);
      expect(daysLeft((await fresh(a)).plusUntil)).toBeCloseTo(30, 1);

      // The next month is added to what is left
      const next = (await buy(a, { product: "PLUS_30" })).data.payment.id as string;
      qpay.paid.set((await db.payment.findUniqueOrThrow({ where: { id: next } })).invoiceId!, 4900);
      await call(null, callback, { query: `?payment=${next}` });
      expect(daysLeft((await fresh(a)).plusUntil)).toBeCloseTo(60, 1);
      expect((await call(null, callback, { query: "?payment=nope" })).status).toBe(404);
    });

    it("keeps the extras free until the chosen day, tells everybody once, and lets only admins try QPay", async () => {
      turnOn();
      const { GET: plus } = await import("@/app/api/plus/route");
      const { announcePaymentsStart, settleRecent } = await import("@/lib/plus");
      const [a, admin] = [await makeUser(), await makeUser({ isAdmin: true })];
      vi.stubEnv("PAYMENTS_FROM", ""); // the keys alone change nothing
      expect((await call(a, plus)).data).toMatchObject({ paymentsOn: false, freeUntil: null, plus: { active: true } });
      expect(await announcePaymentsStart()).toBe(0);

      const day = fromNow(10 * 24 * HOUR).toISOString().slice(0, 10);
      vi.stubEnv("PAYMENTS_FROM", day);
      expect((await call(a, plus)).data).toMatchObject({ paymentsOn: false, canBuy: false, freeUntil: new Date(`${day}T00:00:00+08:00`).toISOString() });
      expect((await buy(a, { product: "PLUS_30" })).status).toBe(503);
      expect(await announcePaymentsStart()).toBeGreaterThan(0);
      expect(await announcePaymentsStart()).toBe(0);
      expect(await db.notification.count({ where: { userId: a.id, type: "plus_start" } })).toBe(1);

      // A payment whose callback got lost is found later
      const { id } = (await buy(admin, { product: "PLUS_30" })).data.payment;
      qpay.paid.set((await db.payment.findUniqueOrThrow({ where: { id } })).invoiceId!, 4900);
      await settleRecent(admin.id);
      expect(await db.payment.findUnique({ where: { id } })).toMatchObject({ status: "PAID" });
    });

    it("needs a pass for the party choices once payments are on", async () => {
      turnOn();
      const { PUT } = await import("@/app/api/lobbies/[lobbyId]/party/route");
      const { GET: boss } = await import("@/app/api/boss/route");
      const { BOSS_LOOKS } = await import("@/lib/plans");
      const { settlePayment } = await import("@/lib/plus");
      const [a, b, stranger] = [await makeUser(), await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const choose = () => call(a, PUT, { params: { lobbyId: lobby.id }, body: { bossLook: "exam" } });
      const name = async () => (await call(b, boss, { query: `?lobbyId=${lobby.id}` })).data.battle.boss.name;
      expect((await choose()).status).toBe(402);
      expect((await buy(stranger, { product: "PARTY_PASS_30", lobbyId: lobby.id })).status).toBe(400);

      // Any member may pay for everybody
      const { id } = (await buy(b, { product: "PARTY_PASS_30", lobbyId: lobby.id })).data.payment;
      qpay.paid.set((await db.payment.findUniqueOrThrow({ where: { id } })).invoiceId!, 9900);
      expect(await settlePayment(id)).toBe("PAID");
      expect((await fresh(b)).plusUntil).toBeNull();
      expect((await choose()).status).toBe(200);
      expect(await name()).toBe(BOSS_LOOKS.exam.name);

      await db.lobby.update({ where: { id: lobby.id }, data: { passUntil: fromNow(-1000) } });
      expect(await name()).not.toBe(BOSS_LOOKS.exam.name);
    });

    it("cancels the order when QPay does not answer", async () => {
      turnOn();
      qpay.down = true;
      const a = await makeUser();
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect((await buy(a, { product: "PLUS_30" })).status).toBe(502);
      error.mockRestore();
      expect(await db.payment.findFirst({ where: { userId: a.id } })).toMatchObject({ status: "CANCELLED", invoiceId: null });
    });
  });

  describe("reports and blocks", () => {
    it("ends contact between two people when one blocks the other", async () => {
      const { POST: block, DELETE: unblock } = await import("@/app/api/blocks/route");
      const { POST: ask } = await import("@/app/api/friendships/route");
      const { GET: search } = await import("@/app/api/users/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const { GET: chat, POST: write } = await import("@/app/api/lobbies/[lobbyId]/messages/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const lobby = await makeLobby([a, b]);
      const params = { lobbyId: lobby.id };
      await befriend(a, b);
      await call(b, write, { params, body: { body: "муу үг" } });
      expect((await call(a, block, { body: { userId: a.id } })).status).toBe(404);
      expect((await call(a, block, { body: { userId: b.id } })).status).toBe(200);

      expect(await db.friendship.count({ where: { requesterId: a.id } })).toBe(0);
      expect((await call(b, ask, { body: { addresseeId: a.id } })).status).toBe(403);
      expect((await call(b, search, { query: `?q=${a.username}` })).data.users).toEqual([]);
      expect((await call(b, profile, { params: { username: a.username } })).status).toBe(404);
      expect((await call(a, profile, { params: { username: b.username } })).data).toMatchObject({ blocked: true, limited: true });
      expect((await call(a, chat, { params })).data.messages).toEqual([]);
      expect((await call(b, chat, { params })).data.messages).toHaveLength(1);
      await call(b, write, { params, body: { body: `@${a.username} хөөе` } });
      expect(await db.notification.count({ where: { userId: a.id, type: { contains: "mention" } } })).toBe(0);

      await call(a, unblock, { body: { userId: b.id } });
      expect((await call(b, ask, { body: { addresseeId: a.id } })).status).toBeLessThan(300);
    });

    it("keeps an adult and a child who do not know each other apart", async () => {
      const { GET: search } = await import("@/app/api/users/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const { POST: ask } = await import("@/app/api/friendships/route");
      const { POST: invite } = await import("@/app/api/lobbies/invite/route");
      const { GET: ranking } = await import("@/app/api/leaderboard/route");
      const face = "https://res.cloudinary.com/ours/image/upload/v1/sidequest/pfp/x.jpg";
      const [adult, kid] = [
        await makeUser({ isProfileComplete: true, avatarUrl: face, xp: 900_000 }),
        await makeUser({ isProfileComplete: true, avatarUrl: face, xp: 900_001, birthDate: new Date(birthday(14)) }),
      ];
      await db.guardianConsent.create({ data: { userId: kid.id, email: "p@test.local", tokenHash: `h-${kid.id}`, status: "GRANTED" } });
      const finds = async (who: User, other: User) => (await call(who, search, { query: `?q=${other.username}` })).data.users.length;
      const looks = async (who: User, other: User) => (await call(who, profile, { params: { username: other.username } })).data;
      const faceOf = async (who: User, other: User) => (await call(who, ranking)).data.leaderboard.find((u: { id: string }) => u.id === other.id).avatarUrl;
      const team = await makeLobby([adult]);

      for (const [who, other] of [[adult, kid], [kid, adult]]) {
        expect(await finds(who, other)).toBe(0);
        expect(await looks(who, other)).toMatchObject({ canAsk: false, user: { avatarUrl: null } });
        expect(await faceOf(who, other)).toBeNull();
        expect((await call(who, ask, { body: { addresseeId: other.id } })).status).toBe(403);
      }
      expect((await call(adult, invite, { body: { lobbyId: team.id, username: kid.username } })).status).toBe(403);

      // A teacher whose class the child joined by its code
      await db.lobbyMember.create({ data: { lobbyId: team.id, userId: kid.id } });
      expect(await finds(adult, kid)).toBe(1);
      expect(await faceOf(kid, adult)).toBe(face);
      expect((await call(kid, ask, { body: { addresseeId: adult.id } })).status).toBe(201);
    });

    it("does not let anybody ask for friendship again and again", async () => {
      const { POST: ask } = await import("@/app/api/friendships/route");
      const { PATCH: answer, DELETE: cancel } = await import("@/app/api/friendships/[id]/route");
      const [a, b] = [await makeUser(), await makeUser()];
      const send = (who: User, other: User) => call(who, ask, { body: { addresseeId: other.id } });
      const { id } = (await send(a, b)).data.friendship;
      await call(b, answer, { params: { id }, body: { action: "DECLINE" } });
      expect((await send(a, b)).status).toBe(409);
      expect((await call(a, cancel, { params: { id } })).status).toBe(404); // the no stays
      expect((await send(b, a)).status).toBe(200); // whoever said no may change their mind
      await call(a, answer, { params: { id }, body: { action: "DECLINE" } });
      await db.friendship.update({ where: { id }, data: { requesterId: a.id, addresseeId: b.id } });
      await db.$executeRaw`UPDATE "Friendship" SET "updatedAt" = now() - interval '31 days' WHERE "id" = ${id}`;
      expect((await send(a, b)).status).toBe(200);

      // Ask, take back, ask: three times a week for one person
      const c = await makeUser();
      const again = async () => {
        const res = await send(a, c);
        if (res.data.friendship) await call(a, cancel, { params: { id: res.data.friendship.id } });
        return res.status;
      };
      expect([await again(), await again(), await again(), await again()]).toEqual([201, 201, 201, 429]);
    });

    it("brings a report to the admins, who can remove the words and suspend the account", async () => {
      const { POST: report } = await import("@/app/api/reports/route");
      const { GET: list, PATCH: decide } = await import("@/app/api/admin/reports/route");
      const { POST: write } = await import("@/app/api/lobbies/[lobbyId]/messages/route");
      const { GET: quests } = await import("@/app/api/quests/route");
      const [a, bully, stranger, admin] = [await makeUser(), await makeUser(), await makeUser(), await makeUser({ isAdmin: true })];
      const params = { lobbyId: (await makeLobby([a, bully])).id };
      const message = (await call(bully, write, { params, body: { body: "муу үг" } })).data.message;
      const body = { kind: "MESSAGE", subjectId: message.id, reason: "BULLYING" };
      expect((await call(stranger, report, { body })).status).toBe(404); // cannot see it, cannot report it
      expect((await call(bully, report, { body })).status).toBe(400);
      expect((await call(a, report, { body: { ...body, reason: "BORING" } })).status).toBe(400);
      expect((await call(a, report, { body })).status).toBe(201);
      expect((await call(a, report, { body })).status).toBe(200); // the same case, not a second one
      expect(await db.report.findMany({ where: { targetId: bully.id } })).toMatchObject([{ snapshot: "муу үг", reporterId: a.id, status: "OPEN" }]);
      expect(await db.notification.count({ where: { userId: bully.id } })).toBe(0);

      expect((await call(a, list)).status).toBe(403);
      const found = (await call(admin, list)).data.reports.find((r: { target: { id: string } }) => r.target.id === bully.id);
      expect((await call(a, decide, { body: { id: found.id, action: "SUSPEND" } })).status).toBe(403);
      expect((await call(admin, decide, { body: { id: found.id, action: "REMOVE" } })).status).toBe(200);
      expect(await db.lobbyMessage.findUnique({ where: { id: message.id } })).toBeNull();
      expect((await call(admin, decide, { body: { id: found.id, action: "SUSPEND" } })).status).toBe(200);
      expect((await call(bully, quests)).status).toBe(401);
      expect((await call(admin, decide, { body: { id: found.id, action: "RESTORE" } })).status).toBe(200);
      expect((await call(bully, quests)).status).toBe(200);
    });

    it("reminds at most twice a day, and only people who want it and still come by", async () => {
      PARENT_CONSENT.on = true;
      const { remindMorning, remindEvening } = await import("@/lib/reminders");
      const { PUT: choose } = await import("@/app/api/push/reminders/route");
      vi.stubEnv("VAPID_PUBLIC_KEY", "k");
      vi.stubEnv("VAPID_PRIVATE_KEY", "k");
      await db.rateLimit.deleteMany();
      // A Tuesday with school. The quests of the day are there since seven.
      const at = (time: string) => new Date(`2027-02-02T${time}:00+08:00`);
      const yesterday = new Date("2027-02-01T00:00:00Z");
      const player = async (data: Partial<User> = {}) => {
        const u = await makeUser({ lastActiveAt: at("00:00"), ...data });
        await db.pushSubscription.create({ data: { userId: u.id, endpoint: `https://push.test/${u.id}`, p256dh: "k", auth: "k" } });
        return u;
      };
      const [a, b, off, gone, risky, kid] = [
        await player(),
        await player({ streak: 6, lastStreakDate: yesterday }),
        await player(),
        await player({ lastActiveAt: new Date("2027-01-10T00:00:00Z") }),
        await player({ streak: 12, lastStreakDate: yesterday }),
        await player({ birthDate: new Date("2012-01-01T00:00:00Z") }), // no parent has answered
      ];
      expect((await call(off, choose, { body: { on: "no" } })).status).toBe(400);
      expect((await call(off, choose, { body: { on: false } })).data).toEqual({ on: false });
      const team = await makeLobby([a, b, off, gone, kid]);
      const quest = { createdAt: at("07:01"), expiresAt: at("23:59"), questType: "DAILY" };
      await makeQuest(team.id, { ...quest, title: "🧩 Урт", minutes: 40 });
      const short = await makeQuest(team.id, { ...quest, title: "🧣 Богино", minutes: 10 });
      const open = await makeQuest(null, { ...quest, title: "🌍 Нийтийн", minutes: 5 });
      const to = (u: User) => phones.got.filter((p) => p.to === u.id);

      phones.got = [];
      expect(await remindMorning(at("10:05"))).toBe(0); // at ten they sit in class
      await remindMorning(at("07:10"));
      await remindMorning(at("07:40")); // the job came twice
      expect(to(a)).toEqual([expect.objectContaining({ title: "🧣 Богино", url: `/quests/${short.id}`, ttl: 10_800 })]);
      expect(to(a)[0].body).toMatch(/^Lobby · 10 минут · 100 XP\. .* боссод 1500 амь үлдлээ\.$/);
      expect(to(b)).toHaveLength(1);
      expect(to(risky)).toEqual([expect.objectContaining({ url: `/quests/${open.id}` })]); // without a team
      for (const u of [off, gone, kid]) expect(to(u)).toEqual([]);

      phones.got = [];
      await remindEvening(at("20:10"));
      await remindEvening(at("20:50"));
      expect(to(risky)).toEqual([expect.objectContaining({ title: "🔥 12 хоног чинь өнөө шөнө тасарна" })]);
      expect(to(b)).toEqual([expect.objectContaining({ title: "🎁 Өнөөдөр 7 дахь өдөр" })]);
      for (const u of [a, off, gone, kid]) expect(to(u)).toEqual([]);

      // On Saturday the morning one waits until ten
      phones.got = [];
      const saturday = (time: string) => new Date(`2027-02-06T${time}:00+08:00`);
      expect(await remindMorning(saturday("07:10"))).toBe(0);
      await makeQuest(team.id, { ...quest, createdAt: saturday("07:01"), expiresAt: saturday("23:59"), title: "🌨️ Амралт" });
      await remindMorning(saturday("10:10"));
      expect(to(a).map((p) => p.title)).toEqual(["🌨️ Амралт"]);

      // On Sunday evening: the boss has little left
      phones.got = [];
      const sunday = new Date("2027-02-07T20:10:00+08:00");
      const big = await makeQuest(team.id, { xpReward: 1000 });
      await db.questSubmission.create({ data: { questId: big.id, userId: b.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", createdAt: saturday("12:00") } });
      await remindEvening(sunday);
      expect(to(a)).toEqual([expect.objectContaining({ body: "Lobby: шөнө дунд хүртэл 500 амь үлдлээ.", url: `/lobbies/${team.id}` })]);

      // A week later the boss is far from beaten, but the team has something to look back at
      phones.got = [];
      for (const day of ["08", "10", "13"]) {
        const q = await makeQuest(team.id, { minutes: 40 });
        await db.questSubmission.create({ data: { questId: q.id, userId: b.id, mediaUrl: shot(), mediaType: "IMAGE", vetoStatus: "APPROVED", createdAt: new Date(`2027-02-${day}T12:00:00+08:00`) } });
      }
      await remindEvening(new Date("2027-02-14T20:10:00+08:00"));
      expect(to(a)).toEqual([expect.objectContaining({ title: "Lobby: 2 цаг утасгүй", url: `/recap?team=${team.id}` })]);
      vi.stubEnv("VAPID_PUBLIC_KEY", "");
      vi.stubEnv("VAPID_PRIVATE_KEY", "");
    });

    it("notes the last visit once an hour", async () => {
      const { GET: me } = await import("@/app/api/auth/me/route");
      const [now, before] = [await makeUser({ lastActiveAt: fromNow(-10 * 60_000) }), await makeUser({ lastActiveAt: fromNow(-3 * HOUR) })];
      for (const u of [now, before]) expect((await call(u, me)).data.user).toMatchObject({ id: u.id, reminders: true });
      await vi.waitFor(async () => expect((await fresh(before)).lastActiveAt.getTime()).toBeGreaterThan(Date.now() - 60_000));
      expect((await fresh(now)).lastActiveAt).toEqual(now.lastActiveAt);
    });

    it("emails only what needs an answer, and never the same person all day", async () => {
      const { createNotification } = await import("@/lib/notifications");
      const [a, withPush] = [await makeUser(), await makeUser()];
      await db.pushSubscription.create({ data: { userId: withPush.id, endpoint: `https://push.test/${withPush.id}`, p256dh: "k", auth: "k" } });
      const tell = (userId: string, type: string) => createNotification({ userId, type, title: type, body: "b" });
      const got = (u: User) => mail.notices.filter((m) => m.to === u.email);
      await tell(a.id, "comment");
      await tell(withPush.id, "lobby_invite");
      for (let i = 0; i < 5; i++) await tell(a.id, "lobby_invite");
      await vi.waitFor(() => expect(got(a)).toHaveLength(3));
      await new Promise((r) => setTimeout(r, 200));
      expect(got(a).map((m) => m.title)).toEqual(["lobby_invite", "lobby_invite", "lobby_invite"]);
      expect(got(withPush)).toEqual([]);
      expect(await db.notification.count({ where: { userId: a.id } })).toBe(6);
    });
  });

  describe("survey and own account", () => {
    it("shows photos, age and interests to friends and lobby mates only", async () => {
      const { GET } = await import("@/app/api/users/[username]/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const [a, friend, mate, stranger] = [
        await makeUser({ birthDate: new Date("2004-05-01"), interests: ["Спорт"], bio: "hi", isProfileComplete: true }),
        await makeUser(),
        await makeUser(),
        await makeUser(),
      ];
      await befriend(a, friend);
      await makeLobby([a, mate]);
      await call(a, submit, { body: { questId: (await makeQuest(null)).id, mediaUrl: shot() } });
      const look = async (who: User) => (await call(who, GET, { params: { username: a.username } })).data;
      for (const who of [a, friend, mate]) {
        const seen = await look(who);
        expect(seen).toMatchObject({ limited: false, user: { interests: ["Спорт"], bio: "hi" } });
        expect(seen.user.age).toBeGreaterThan(15);
        expect(seen.recentSubmissions).toHaveLength(1);
      }
      expect(await look(stranger)).toMatchObject({ limited: true, recentSubmissions: [], user: { age: null, bio: null, interests: [], displayName: a.displayName } });
      expect((await look(friend)).user).not.toHaveProperty("birthDate");
    });

    it("publishes survey averages from five answers up", async () => {
      const { getImpact } = await import("@/lib/impact");
      const { POST } = await import("@/app/api/pulse/route");
      const week = "2020-01-06";
      await db.pulseCheck.deleteMany({ where: { week } });
      const answer = async () => db.pulseCheck.create({ data: { userId: (await makeUser()).id, week, connected: 4, outsideDays: 3 } });
      const shown = async () => (await getImpact()).pulse.find((p) => p.week === week);
      for (let i = 0; i < 4; i++) await answer();
      expect(await shown()).toBeUndefined();
      await answer();
      expect(await shown()).toEqual({ week, answers: 5, connected: 4, outsideDays: 3 });

      const a = await makeUser();
      expect((await call(a, POST, { body: { connected: 6, outsideDays: 1 } })).status).toBe(400);
      for (const connected of [2, 5]) await call(a, POST, { body: { connected, outsideDays: 1 } });
      expect(await db.pulseCheck.findMany({ where: { userId: a.id } })).toMatchObject([{ connected: 5 }]);
    });

    it("compares the first answer of a person with a newer one, four weeks later at the earliest", async () => {
      const { getImpact } = await import("@/lib/impact");
      await db.pulseCheck.deleteMany();
      type Answer = [week: string, connected: number, outsideDays: number, screenHours: number | null];
      const person = async (...answers: Answer[]) => {
        const { id: userId } = await makeUser();
        await db.pulseCheck.createMany({ data: answers.map(([week, connected, outsideDays, screenHours]) => ({ userId, week, connected, outsideDays, screenHours })) });
      };
      for (let i = 0; i < 4; i++) await person(["2026-01-05", 2, 1, 8], ["2026-01-12", 5, 7, null], ["2026-02-02", 3, 4, 5]);
      await person(["2026-01-05", 1, 7, 6], ["2026-01-26", 5, 0, 1]); // three weeks are too short
      await person(["2026-01-05", 1, 1, null]);
      const soon = { people: 4, first: null, last: null };
      expect((await getImpact()).change).toEqual({ screen: soon, connected: soon, outside: soon });

      // The fifth one never told the hours of the phone
      await person(["2026-01-05", 3, 2, null], ["2026-03-02", 5, 6, null]);
      expect((await getImpact()).change).toEqual({ screen: soon, connected: { people: 5, first: 2.2, last: 3.4 }, outside: { people: 5, first: 1.2, last: 4.4 } });
      await db.pulseCheck.deleteMany();
    });

    it("asks for the hours of the phone every four weeks, after the two questions of the week", async () => {
      const { GET, POST } = await import("@/app/api/pulse/route");
      const { mongoliaWeekKey } = await import("@/lib/mongolia-time");
      const a = await makeUser();
      const ago = (weeks: number) => mongoliaWeekKey(fromNow(-weeks * 7 * 24 * HOUR));
      const state = async () => {
        const { answered, askScreen, lastScreen } = (await call(a, GET)).data;
        return { answered, askScreen, lastScreen };
      };
      expect(await state()).toEqual({ answered: false, askScreen: true, lastScreen: null });
      expect((await call(a, POST, { body: { screenHours: 5 } })).status).toBe(409);
      expect((await call(a, POST, { body: { connected: 4, outsideDays: 2 } })).status).toBe(200);
      for (const screenHours of [0, 9, 2.5]) expect((await call(a, POST, { body: { screenHours } })).status).toBe(400);
      expect(await state()).toEqual({ answered: true, askScreen: true, lastScreen: null });
      expect((await call(a, POST, { body: { screenHours: 5 } })).status).toBe(200);
      expect(await state()).toEqual({ answered: true, askScreen: false, lastScreen: 5 });
      // Answering the two questions again does not lose the hours
      await call(a, POST, { body: { connected: 5, outsideDays: 3 } });
      expect(await db.pulseCheck.findMany({ where: { userId: a.id } })).toMatchObject([{ connected: 5, outsideDays: 3, screenHours: 5 }]);

      await db.pulseCheck.updateMany({ where: { userId: a.id }, data: { week: ago(3) } });
      expect(await state()).toEqual({ answered: false, askScreen: false, lastScreen: 5 });
      await db.pulseCheck.updateMany({ where: { userId: a.id }, data: { week: ago(4) } });
      expect(await state()).toEqual({ answered: false, askScreen: true, lastScreen: 5 });
    });

    it("gives a lobby its daily quests once, even when the job runs twice", async () => {
      const { GET, POST } = await import("@/app/api/cron/ai-daily-quests/route");
      const { mongoliaEndOfDay } = await import("@/lib/mongolia-time");
      vi.stubEnv("CRON_SECRET", "cron-test-secret");
      await db.lobby.updateMany({ data: { isActive: false } });
      const [a, admin] = [await makeUser(), await makeUser({ isAdmin: true })];
      const lobby = await makeLobby([a]);
      const run = () => GET(new Request("http://x/api", { headers: { authorization: "Bearer cron-test-secret" } }));
      expect((await GET(new Request("http://x/api"))).status).toBe(401);
      expect(await (await run()).json()).toMatchObject({ lobbies: 1, inserted: 5 });
      expect(await (await run()).json()).toMatchObject({ inserted: 0 });
      const quests = await db.quest.findMany({ where: { lobbyId: lobby.id } });
      expect(quests).toHaveLength(5);
      // They last until midnight in Mongolia, not until midnight in London (08:00 there)
      for (const q of quests) expect(q.expiresAt).toEqual(mongoliaEndOfDay());
      // Somebody finished two and they are over: the board fills up to five again
      await db.quest.updateMany({ where: { id: { in: quests.slice(0, 2).map((q) => q.id) } }, data: { expiresAt: fromNow(-HOUR) } });
      expect((await call(admin, POST as unknown as Handler, {})).status).toBe(200);
    });

    it("gives everybody three public quests a day that pay half", async () => {
      const { GET } = await import("@/app/api/quests/route");
      const { fillPublicQuests, PUBLIC_PER_DAY } = await import("@/lib/quests");
      await db.quest.deleteMany({ where: { lobbyId: null } });
      await db.rateLimit.deleteMany();
      const a = await makeUser();
      const seen = async () => (await call(a, GET)).data.quests.filter((q: { lobbyId: string | null }) => q.lobbyId === null);
      const first = await seen();
      expect(first).toHaveLength(PUBLIC_PER_DAY);
      for (const q of first) expect(q.xpReward).toBeLessThanOrEqual(125);
      // Everybody can light a window of the city every day
      expect(first.filter((q: { pillar: string }) => q.pillar === "KIND")).toHaveLength(1);
      expect(new Set(first.map((q: { pillar: string }) => q.pillar)).size).toBe(PUBLIC_PER_DAY);
      expect(await seen()).toHaveLength(PUBLIC_PER_DAY);
      await db.rateLimit.deleteMany();
      expect(await fillPublicQuests()).toBe(0);
    });

    it("gives the trivia medal for ten correct answers", async () => {
      const { checkAchievements } = await import("@/lib/achievements");
      await db.achievement.upsert({ where: { key: "trivia_perfect" }, update: {}, create: { key: "trivia_perfect", name: "Trivia King", description: "d", iconEmoji: "x" } });
      const [a, author] = [await makeUser(), await makeUser()];
      const answer = async (isCorrect: boolean) => {
        const q = await db.triviaQuestion.create({ data: { question: "?", options: ["a", "b", "c", "d"], correctIndex: 0, creatorId: author.id, status: "APPROVED" } });
        await db.userTriviaAnswer.create({ data: { userId: a.id, questionId: q.id, selectedIndex: isCorrect ? 0 : 1, isCorrect } });
      };
      for (let i = 0; i < 10; i++) await answer(i > 0);
      expect(await checkAchievements(a.id, { triviaCorrect: true })).toEqual([]);
      await answer(true);
      expect(await checkAchievements(a.id, { triviaCorrect: true })).toEqual(["trivia_perfect"]);
    });

    it("keeps the old phone number when the form does not send one", async () => {
      const { POST } = await import("@/app/api/user/complete-profile/route");
      const a = await makeUser({ phone: "99112233" });
      const done = await call(a, POST, { body: { birthDate: "1990-05-01", interests: ["Спорт"], bio: "" } });
      expect(done.status).toBe(200);
      expect(await fresh(a)).toMatchObject({ phone: "99112233", isProfileComplete: true, birthDate: a.birthDate });
    });

    it("deletes my own account with the password only", async () => {
      const { DELETE } = await import("@/app/api/auth/me/route");
      const { hashPassword } = await import("@/lib/auth");
      await makeUser({ isAdmin: true });
      const [a, b] = [await makeUser({ passwordHash: await hashPassword("secret123") }), await makeUser()];
      const lobby = await makeLobby([a, b]);
      await db.payment.create({ data: { product: "PLUS_30", amount: 4900, userId: a.id } });
      await makeQuest(null, { forUserId: a.id });
      expect((await call(a, DELETE, { body: { password: "wrong" } })).status).toBe(403);
      expect((await call(a, DELETE, { body: { password: "secret123" } })).status).toBe(200);
      expect(await db.user.findUnique({ where: { id: a.id } })).toBeNull();
      expect(await db.quest.count({ where: { forUserId: a.id } })).toBe(0);
      expect(await db.lobby.findUnique({ where: { id: lobby.id } })).toMatchObject({ ownerId: b.id });
    });
  });

  describe("pairs", () => {
    const pairRoute = () => import("@/app/api/pair/route");
    const ask = async (from: User, to: User) => call(from, (await pairRoute()).POST, { body: { userId: to.id } });
    const patch = async (user: User, body: object) => call(user, (await pairRoute()).PATCH, { body });
    const see = async (user: User) => (await call(user, (await pairRoute()).GET)).data;
    const today = async (user: User, body: object) => call(user, (await import("@/app/api/pair/today/route")).POST, { body });
    const swipe = async (user: User, ideaId: string, liked = true) => call(user, (await import("@/app/api/pair/swipe/route")).POST, { body: { ideaId, liked } });
    const plan = async (user: User, ideaId: string) => call(user, (await import("@/app/api/pair/date/route")).POST, { body: { ideaId } });
    const accept = async (from: User, to: User) => {
      await ask(from, to);
      const { single } = await see(to);
      return patch(to, { action: "accept", id: single.asks[0].id });
    };
    const couple = async (data: Partial<User> = {}) => {
      const [a, b] = [await makeUser(data), await makeUser(data)];
      await befriend(a, b);
      expect((await accept(a, b)).status).toBe(200);
      return [a, b] as const;
    };

    it("starts only between friends of nearly the same age, and only when both say yes", async () => {
      const [a, b, stranger, older, young] = [
        await makeUser({ birthDate: new Date(birthday(16)) }),
        await makeUser({ birthDate: new Date(birthday(17)) }),
        await makeUser({ birthDate: new Date(birthday(16)) }),
        await makeUser({ birthDate: new Date(birthday(18)) }),
        await makeUser({ birthDate: null }),
      ];
      for (const u of [a, b]) await db.guardianConsent.create({ data: { userId: u.id, email: "p@test.local", tokenHash: u.id, status: "GRANTED" } });
      for (const u of [b, older, young]) await befriend(a, u);

      expect((await see(a)).single.friends.map((f: User) => f.id)).toEqual([b.id]);
      for (const u of [stranger, older, young]) expect((await ask(a, u)).status).toBe(403);
      expect((await ask(a, b)).data).toEqual({ result: "asked" });
      expect((await ask(a, b)).status).toBe(409);
      expect((await see(a)).pair).toBeNull();

      // Not even the one who asked can say yes
      const { asked } = (await see(a)).single;
      expect((await patch(a, { action: "accept", id: asked.id })).status).toBe(404);
      expect((await patch(b, { action: "accept", id: asked.id })).status).toBe(200);
      expect((await see(a)).pair).toMatchObject({ days: 0, side: "asker", partner: { id: b.id }, pet: { stage: 0 } });
    });

    it("keeps a no quiet, and does not let the same person ask again", async () => {
      const [a, b] = [await makeUser(), await makeUser()];
      await befriend(a, b);
      await ask(a, b);
      const { single } = await see(b);
      await db.notification.deleteMany({ where: { userId: a.id } });
      expect((await patch(b, { action: "close", id: single.asks[0].id })).status).toBe(200);
      expect(await db.notification.count({ where: { userId: a.id } })).toBe(0);
      expect((await see(a)).single.asked).toBeNull();
      expect((await ask(a, b)).status).toBe(409);
      // The one who said no may change their mind
      expect((await ask(b, a)).data).toEqual({ result: "asked" });
    });

    it("lets nobody be in two pairs, and takes two questions that cross as a yes", async () => {
      const [a, b, c] = [await makeUser(), await makeUser(), await makeUser()];
      await befriend(a, b);
      await befriend(b, c);
      await befriend(a, c);
      await ask(c, b);
      expect((await ask(a, b)).data).toEqual({ result: "asked" });
      expect((await ask(b, a)).data).toEqual({ result: "started" });
      expect((await see(c)).single.asked).toBeNull();
      expect((await ask(c, b)).status).toBe(409);
      expect((await ask(b, c)).status).toBe(409);
      expect(await db.pair.count({ where: { OR: [{ askerId: b.id }, { partnerId: b.id }], startedAt: { not: null }, endedAt: null } })).toBe(1);
    });

    it("shows an answer only for an answer, and feeds the pet when both came", async () => {
      const [a, b] = await couple();
      expect((await today(a, { answer: "  Үнэг  " })).status).toBe(200);
      expect((await today(a, { answer: "Чоно" })).status).toBe(409);
      expect((await today(a, { answer: "x".repeat(201) })).status).toBe(400);
      expect((await see(b)).pair).toMatchObject({ today: { mine: null, theirs: null, theyAnswered: true }, pet: { days: 0, stage: 0, fed: { me: false, partner: true } } });
      expect(JSON.stringify(await see(b))).not.toContain("Үнэг");

      expect((await today(b, { sticker: "hug" })).status).toBe(200);
      expect((await today(b, { sticker: "nope" })).status).toBe(400);
      expect((await see(b)).pair).toMatchObject({ today: { theirs: null }, pet: { days: 1, stage: 1, asleep: false } });
      await today(b, { answer: "Туулай" });
      expect((await see(b)).pair.today).toMatchObject({ mine: "Туулай", theirs: "Үнэг" });
      expect((await see(a)).pair.today).toMatchObject({ theirs: "Туулай", sticker: { theirs: "hug" } });

      await db.pairDay.updateMany({ data: { day: new Date("2026-01-01T00:00:00Z") }, where: { pair: { askerId: a.id } } });
      expect((await see(a)).pair).toMatchObject({ pet: { days: 1, asleep: true }, memories: [{ mine: "Үнэг", theirs: "Туулай" }], today: { mine: null } });
    });

    it("makes one date a day from an idea both like, seen and approved by the two only", async () => {
      const [a, b] = await couple();
      const other = await makeUser();
      await befriend(a, other);
      expect((await swipe(a, "handshake")).data).toEqual({ match: false });
      expect((await plan(a, "handshake")).status).toBe(409);
      expect((await see(b)).pair.liked).toEqual([]);
      expect((await swipe(b, "handshake")).data).toEqual({ match: true });
      await swipe(a, "stars");
      await swipe(b, "stars");
      await swipe(b, "shagai", false);
      expect((await see(a)).pair.liked.sort()).toEqual(["handshake", "stars"]);

      const { startDate } = await import("@/lib/pair");
      const pair = await db.pair.findFirstOrThrow({ where: { askerId: a.id } });
      const both = await Promise.allSettled([1, 2].map(() => startDate(pair, "handshake", { xp: 40, coins: 10, difficulty: "EASY" })));
      expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
      expect((await plan(a, "stars")).status).toBe(409);
      const quest = await db.quest.findFirstOrThrow({ where: { ideaId: "handshake", pairId: { not: null } }, orderBy: { createdAt: "desc" } });

      const { GET: list } = await import("@/app/api/quests/route");
      const { GET: one } = await import("@/app/api/quests/[questId]/route");
      const { POST: submit } = await import("@/app/api/submissions/route");
      const { POST: vote } = await import("@/app/api/submissions/[submissionId]/vote/route");
      const sees = async (u: User) => (await call(u, list)).data.quests.some((q: { id: string }) => q.id === quest.id);
      expect([await sees(a), await sees(b), await sees(other)]).toEqual([true, true, false]);
      expect((await call(other, one, { params: { questId: quest.id } })).status).toBe(404);
      const send = (u: User) => call(u, submit, { body: { questId: quest.id, mediaUrl: shot(), mediaType: "IMAGE" } });
      expect((await send(other)).status).toBe(404);

      const sent = await send(a);
      expect(sent.data).toMatchObject({ pending: true, submission: { vetoStatus: "PENDING" } });
      const params = { submissionId: sent.data.submission.id };
      expect((await call(other, vote, { body: { verdict: "APPROVE" }, params })).status).toBe(403);
      expect((await call(a, vote, { body: { verdict: "APPROVE" }, params })).status).toBe(400);
      expect((await call(b, vote, { body: { verdict: "APPROVE" }, params })).status).toBe(200);
      expect((await fresh(a)).xp).toBeGreaterThanOrEqual(quest.xpReward);

      const { GET: feed } = await import("@/app/api/feed/route");
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      expect((await call(other, feed)).data.events.filter((e: { type: string }) => e.type === "submission")).toEqual([]);
      expect((await call(other, profile, { params: { username: a.username } })).data).toMatchObject({ recentSubmissions: [], partner: null });
      expect((await see(b)).pair).toMatchObject({ dates: 1, lastDate: 0, canStart: false, photos: [{ mine: false }] });
    });

    it("tells the profile only when both want it", async () => {
      const [a, b] = await couple();
      const [friend, stranger] = [await makeUser(), await makeUser()];
      await befriend(a, friend);
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      const partnerOf = async (viewer: User) => (await call(viewer, profile, { params: { username: a.username } })).data.partner;
      await patch(a, { shows: true, metOn: "2024-01-10", petName: "Бумба" });
      expect(await partnerOf(friend)).toBeNull();
      await patch(b, { shows: true });
      expect(await partnerOf(friend)).toMatchObject({ id: b.id });
      expect(await partnerOf(stranger)).toBeNull();
      expect((await patch(a, { metOn: "2999-01-01" })).status).toBe(400);
      expect((await see(b)).pair).toMatchObject({ metOn: "2024-01-10", pet: { name: "Бумба" }, shows: { me: true, partner: true } });
    });

    it("gives the distance only to two who both shared, never the place", async () => {
      const [a, b] = await couple();
      const { POST: share, DELETE: stop } = await import("@/app/api/pair/spot/route");
      await call(a, share, { body: { latitude: 47.918812, longitude: 106.916891 } });
      const waiting = await see(b);
      expect(waiting.pair.spot).toEqual({ mineUntil: null, theyWait: true, km: null });
      expect(JSON.stringify(waiting)).not.toMatch(/47\.9|106\.9/);
      expect(await db.pair.findFirst({ where: { askerId: a.id } })).toMatchObject({ askerSpot: "47.92,106.92" });
      await call(b, share, { body: { latitude: 47.884, longitude: 106.9155 } });
      expect((await see(a)).pair.spot).toMatchObject({ km: 4 });
      await db.pair.updateMany({ where: { askerId: a.id }, data: { askerSpotAt: fromNow(-2 * HOUR) } });
      expect((await see(b)).pair.spot).toMatchObject({ theyWait: false, km: null });
      await call(b, stop);
      expect(await db.pair.findFirst({ where: { askerId: a.id } })).toMatchObject({ partnerSpot: null });
      expect((await call(a, share, { body: { latitude: 100, longitude: 0 } })).status).toBe(400);
      // Many made-up places, and the distances from them, would tell where the other one is
      expect((await call(a, share, { body: { latitude: 47.9, longitude: 106.9 } })).status).toBe(200);
      expect((await call(a, share, { body: { latitude: 47.8, longitude: 106.8 } })).status).toBe(429);
    });

    it("sells a frame for two once, one half for each, and takes it off at the end", async () => {
      const [a, b] = await couple({ coins: 600 });
      const single = await makeUser({ coins: 600 });
      const { POST: buy } = await import("@/app/api/shop/route");
      const { POST: wear } = await import("@/app/api/shop/equip-frame/route");
      const item = await db.shopItem.create({ data: { name: `Half heart ${Date.now()}`, description: "d", price: 500, itemType: "AVATAR_FRAME", value: "pair-heart", iconEmoji: "💗", rarity: "RARE" } });
      expect((await call(single, buy, { body: { shopItemId: item.id } })).status).toBe(409);
      expect((await call(a, buy, { body: { shopItemId: item.id } })).status).toBe(201);
      expect((await call(b, buy, { body: { shopItemId: item.id } })).status).toBe(409);
      expect((await fresh(a)).coins + (await fresh(b)).coins).toBe(700);
      for (const [u, half] of [[a, "pair-heart-l"], [b, "pair-heart-r"]] as const) {
        const own = await db.userShopItem.findMany({ where: { userId: u.id, shopItemId: item.id } });
        expect(own.length).toBe(1);
        expect((await call(u, wear, { body: { purchaseId: own[0].id } })).data.equippedFrameValue).toBe(half);
      }

      // One of the two is enough to end it, and the other gets no message
      await db.notification.deleteMany({ where: { userId: a.id } });
      expect((await call(b, (await pairRoute()).DELETE)).status).toBe(200);
      expect([(await fresh(a)).equippedFrameValue, (await fresh(b)).equippedFrameValue]).toEqual([null, null]);
      expect(await db.notification.count({ where: { userId: a.id } })).toBe(0);
      const own = await db.userShopItem.findFirstOrThrow({ where: { userId: a.id, shopItemId: item.id } });
      expect((await call(a, wear, { body: { purchaseId: own.id } })).status).toBe(409);
    });

    it("brings everything back within 30 days, and forgets it after", async () => {
      const { pairHousekeeping } = await import("@/lib/pair");
      const [a, b] = await couple();
      await today(a, { note: "Маргааш уулзъя" });
      await today(b, { note: "Тэгье" });
      await patch(a, { petName: "Бумба" });
      await call(a, (await pairRoute()).DELETE);
      expect((await today(a, { note: "x" })).status).toBe(404);
      await accept(b, a);
      expect((await see(b)).pair).toMatchObject({ side: "partner", pet: { name: "Бумба", days: 1 } });

      const { DELETE: unfriend } = await import("@/app/api/friendships/[id]/route");
      const f = await db.friendship.findFirstOrThrow({ where: { requesterId: a.id } });
      await call(a, unfriend, { params: { id: f.id } });
      expect((await see(b)).pair).toBeNull();
      await pairHousekeeping();
      const where = { OR: [{ askerId: a.id }, { partnerId: a.id }] };
      expect(await db.pair.count({ where })).toBe(1);
      await pairHousekeeping(fromNow(31 * 24 * HOUR));
      expect(await db.pair.count({ where })).toBe(0);
      expect(await db.pairDay.count({ where: { askerNote: "Маргааш уулзъя" } })).toBe(0);
    });

    it("ends with a block, and brings the words to the admin with a report", async () => {
      const [a, b] = await couple();
      await today(a, { note: "муухай үг" });
      const { POST: report } = await import("@/app/api/reports/route");
      const { POST: block } = await import("@/app/api/blocks/route");
      expect((await call(b, report, { body: { kind: "USER", userId: a.id, reason: "BULLYING" } })).status).toBeLessThan(300);
      const row = await db.report.findFirstOrThrow({ where: { targetId: a.id } });
      expect(row.snapshot).toContain("муухай үг");
      await call(b, block, { body: { userId: a.id } });
      expect((await see(a)).pair).toBeNull();
      expect((await ask(a, b)).status).toBe(403);
    });

    it("tells both about a round number of days once, and keeps dates private after an account is gone", async () => {
      const { pairHousekeeping } = await import("@/lib/pair");
      const { deleteUser } = await import("@/lib/admin-delete");
      const [a, b] = await couple();
      const admin = await makeUser({ isAdmin: true });
      await db.pair.updateMany({ where: { askerId: a.id }, data: { startedAt: fromNow(-7 * 24 * HOUR) } });
      await pairHousekeeping();
      await pairHousekeeping();
      expect(await db.notification.count({ where: { type: "pair_day", userId: { in: [a.id, b.id] } } })).toBe(2);

      await swipe(a, "stars");
      await swipe(b, "stars");
      const { questId } = (await plan(b, "stars")).data;
      await deleteUser(a.id, admin.id);
      expect((await see(b)).pair).toBeNull();
      const { GET: one } = await import("@/app/api/quests/[questId]/route");
      expect((await call(b, one, { params: { questId } })).status).toBe(404);
    });
  });

  describe("secret friends", () => {
    type Team = { id: string };
    type Step = "join" | "leave" | "cancel" | "draw" | "show" | "thanks";
    const route = () => import("@/app/api/secret/route");
    const at = (team: Team) => `?team=${team.id}`;
    const state = async (u: User, team: Team) => (await call(u, (await route()).GET, { query: at(team) })).data;
    const act = async (u: User, team: Team, body: object) => (await call(u, (await route()).POST, { query: at(team), body }));
    const step = async (u: User, team: Team, action: Step) => (await act(u, team, { action })).status;
    const inDays = async (days: number) => (await import("@/lib/secret-content")).shiftDay((await import("@/lib/mongolia-time")).mongoliaDateKey(), days);
    const game = (team: Team) => db.secretGame.findFirstOrThrow({ where: { lobbyId: team.id }, orderBy: { createdAt: "desc" }, include: { players: true } });
    /** Turn the calendar until the game of this team comes out in so many days */
    const due = async (team: Team, days: number) => db.secretGame.updateMany({ where: { lobbyId: team.id }, data: { day: new Date(`${await inDays(days)}T00:00:00Z`) } });
    /** Messages are written after the answer: wait for them, and a moment longer, because there must not be more. */
    const told = async (type: string, users: { id: string }[], times: number) => {
      const count = () => db.notification.count({ where: { type: `secret_${type}`, userId: { in: users.map((u) => u.id) } } });
      await expect.poll(count, { timeout: 5000 }).toBe(times);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(await count()).toBe(times);
    };
    const people = async (ages: number[]) => {
      const list: User[] = [];
      for (const age of ages) {
        const u = await makeUser({ birthDate: new Date(birthday(age)) });
        if (age < 18) await db.guardianConsent.create({ data: { userId: u.id, email: "p@test.local", tokenHash: `h-${u.id}`, status: "GRANTED" } });
        list.push(u);
      }
      return list;
    };
    /** Everybody has somebody, and somebody has everybody */
    const whole = (players: { userId: string; friendId: string | null }[]) => {
      const ids = players.map((p) => p.userId).sort();
      expect(players.map((p) => p.friendId).sort()).toEqual(ids);
      for (const p of players) expect(p.friendId).not.toBe(p.userId);
    };
    /** A team in which everybody plays and the draw is over */
    async function running(ages: number[]) {
      const users = await people(ages);
      const team = await makeLobby(users);
      expect((await act(users[0], team, { action: "start", day: await inDays(3) })).status).toBe(200);
      for (const u of users.slice(1)) expect(await step(u, team, "join")).toBe(200);
      expect(await step(users[0], team, "draw")).toBe(200);
      return { users, team };
    }

    beforeAll(async () => void (await db.secretGame.deleteMany()));
    // Games come out at eight in the evening. Here it is always between ten and eleven in the morning, also when the suite runs at night.
    beforeEach(async () => {
      const { outAt } = await import("@/lib/secret-content");
      const morning = outAt(await inDays(0)).getTime() - 10 * HOUR;
      vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true, now: morning + (Date.now() % HOUR) });
    });
    afterEach(() => void vi.useRealTimers());

    it("keeps the secret from the first press to the evening on which it all comes out", async () => {
      const users = await people([16, 16, 17, 15]);
      const [host, b, c, d] = users;
      const outsider = await makeUser();
      const team = await makeLobby(users);
      const day = await inDays(3);

      expect((await call(outsider, (await route()).GET, { query: at(team) })).status).toBe(403);
      expect((await call(host, (await route()).GET, {})).status).toBe(400);
      expect(await state(b, team)).toMatchObject({ team: { members: 4 }, mayStart: true, mayPlay: true, game: null });
      for (const wrong of [0, 1, 22, -3]) expect((await act(b, team, { action: "start", day: await inDays(wrong) })).status).toBe(400);
      expect((await act(b, team, { action: "start", day: "2026-13-40" })).status).toBe(400);
      expect((await act(host, team, { action: "start", day })).data.game).toMatchObject({ stage: "joining", day, left: 3, playing: true, manages: true, give: null, got: null, drawsOn: await inDays(1) });
      expect((await act(b, team, { action: "start", day })).status).toBe(409);
      expect(await step(outsider, team, "join")).toBe(403);
      expect(await step(b, team, "join")).toBe(200);
      expect(await step(b, team, "join")).toBe(200);
      expect(await step(host, team, "draw")).toBe(409); // two are no secret
      expect(await step(c, team, "join")).toBe(200);
      expect(await step(d, team, "join")).toBe(200);
      expect(await step(b, team, "draw")).toBe(403);
      expect(await parallel(host, 3, (await route()).POST, { query: at(team), body: { action: "draw" } })).toEqual([200, 409, 409]);
      expect(await step(outsider, team, "join")).toBe(403);
      await told("start", users, 3);
      await told("drawn", users, 4);

      const { players, id } = await game(team);
      whole(players);
      const friendOf = (u: User) => users.find((x) => x.id === players.find((p) => p.userId === u.id)!.friendId)!;
      const giverOf = (u: User) => users.find((x) => x.id === players.find((p) => p.friendId === u.id)!.userId)!;
      for (const u of users) {
        const seen = (await state(u, team)).game;
        expect(seen.give.to.id).toBe(friendOf(u).id);
        expect(seen).toMatchObject({ stage: "running", pairs: [], total: 0, got: { deeds: 0, did: [], parcels: [], from: null, guessId: null } });
      }

      // A kind thing counts once, and tells only that there was one
      const { deeds } = (await state(host, team)).game.give;
      const other = (await import("@/lib/secret-content")).DEEDS.find((x) => !deeds.includes(x.id))!;
      expect((await act(host, team, { action: "deed", id: other.id })).status).toBe(404);
      expect((await act(host, team, { action: "deed", id: deeds[0] })).data.game.give.done).toEqual([deeds[0]]);
      expect((await act(host, team, { action: "deed", id: deeds[0] })).status).toBe(200);
      expect((await act(outsider, team, { action: "deed", id: deeds[0] })).status).toBe(403);
      const lucky = friendOf(host);
      expect((await state(lucky, team)).game.got).toMatchObject({ deeds: 1, did: [] });

      // One parcel a day, and never the same one twice
      expect((await act(host, team, { action: "parcel", id: "nothing" })).status).toBe(404);
      expect((await act(host, team, { action: "parcel", id: "star" })).data.game.give).toMatchObject({ sent: ["star"], sentToday: true });
      expect((await act(host, team, { action: "parcel", id: "tea" })).status).toBe(409);
      await db.secretPlayer.update({ where: { gameId_userId: { gameId: id, userId: lucky.id } }, data: { parcelOn: new Date(`${await inDays(-1)}T00:00:00Z`) } });
      expect((await act(host, team, { action: "parcel", id: "star" })).status).toBe(409);
      expect((await act(host, team, { action: "parcel", id: "tea" })).status).toBe(200);
      expect((await state(lucky, team)).game.got.parcels).toEqual(["star", "tea"]);
      await told("deed", users, 1);
      await told("parcel", users, 2);

      expect((await act(lucky, team, { action: "guess", id: lucky.id })).status).toBe(404);
      expect((await act(lucky, team, { action: "guess", id: outsider.id })).status).toBe(404);
      expect((await act(lucky, team, { action: "guess", id: host.id })).data.game.got.guessId).toBe(host.id);
      expect(await step(lucky, team, "thanks")).toBe(409);

      // The home page and the page of the team know enough to say that something waits
      const { GET: teams } = await import("@/app/api/lobbies/route");
      const { GET: one } = await import("@/app/api/lobbies/[lobbyId]/route");
      const line = { id, stage: "running", day, left: 3, count: 4, playing: true, parcels: 2 };
      expect((await call(lucky, teams)).data.lobbies[0].secret).toEqual(line);
      expect((await call(lucky, one, { params: { lobbyId: team.id } })).data.lobby.secret).toEqual(line);

      expect(await step(host, team, "show")).toBe(409); // not today
      await due(team, 0);
      expect(await step(b, team, "show")).toBe(403);
      expect(await step(host, team, "show")).toBe(200);
      expect(await step(host, team, "show")).toBe(409);
      const after = (await state(lucky, team)).game;
      expect(after).toMatchObject({ stage: "out", total: 3, got: { from: { id: host.id }, did: [deeds[0]], thanked: false } });
      expect(after.pairs).toHaveLength(4);
      expect(await step(lucky, team, "thanks")).toBe(200);
      expect(await step(lucky, team, "thanks")).toBe(200);
      expect((await act(host, team, { action: "deed", id: deeds[1] })).status).toBe(409);
      await told("shown", users, 4);
      await told("thanks", [giverOf(lucky)], 1);

      // A new game takes the place of the old one
      expect((await act(b, team, { action: "start", day: await inDays(7) })).data.game).toMatchObject({ stage: "joining", manages: true });
      expect(await step(c, team, "cancel")).toBe(403);
      expect(await step(b, team, "cancel")).toBe(200);
      expect((await state(b, team)).game.stage).toBe("out");
    });

    it("gives nobody a person that is far from them in age, or behind a block", async () => {
      // One adult among minors sits out and hears why. Two adults have each other.
      const mixed = await running([30, 14, 15, 16]);
      const first = await game(mixed.team);
      whole(first.players);
      expect(first.players).toHaveLength(3);
      await told("off", mixed.users, 1);
      expect((await state(mixed.users[0], mixed.team)).game).toMatchObject({ playing: false, give: null, got: null });
      const two = await running([30, 40, 14, 15, 16]);
      const { players } = await game(two.team);
      whole(players);
      expect(players.find((p) => p.userId === two.users[0].id)!.friendId).toBe(two.users[1].id);

      // At home age does not matter
      const family = await people([45, 14, 16]);
      const home = await makeLobby(family);
      await db.lobby.update({ where: { id: home.id }, data: { kind: "FAMILY" } });
      await act(family[0], home, { action: "start", day: await inDays(2) });
      for (const u of family.slice(1)) await step(u, home, "join");
      expect(await step(family[0], home, "draw")).toBe(200);
      whole((await game(home)).players);

      // Three of whom one has blocked another cannot be drawn. The answer does not say why.
      const four = await people([16, 16, 16, 16]);
      const team = await makeLobby(four);
      await db.block.create({ data: { blockerId: four[1].id, blockedId: four[2].id } });
      await act(four[0], team, { action: "start", day: await inDays(2) });
      for (const u of four.slice(1, 3)) await step(u, team, "join");
      const no = await act(four[0], team, { action: "draw" });
      expect(no.status).toBe(409);
      expect(no.data.error).toContain("Насаараа ойр");
      await step(four[3], team, "join");
      expect(await step(four[0], team, "draw")).toBe(200);
      const drawn = (await game(team)).players;
      whole(drawn);
      const friend = (u: User) => drawn.find((p) => p.userId === u.id)!.friendId;
      expect(friend(four[1])).not.toBe(four[2].id);
      expect(friend(four[2])).not.toBe(four[1].id);
    });

    it("is handed out by the teacher in a class, who does not play", async () => {
      const [teacher, ...students] = await people([35, 15, 15, 16, 16]);
      const team = await makeLobby([teacher, ...students]);
      await db.lobby.update({ where: { id: team.id }, data: { kind: "CLASSROOM", approvedAt: new Date() } });
      const day = await inDays(7);
      expect((await act(students[0], team, { action: "start", day })).status).toBe(403);
      expect((await act(teacher, team, { action: "start", day })).data).toMatchObject({ mayPlay: false, game: { playing: false, manages: true, players: [] } });
      expect(await step(teacher, team, "join")).toBe(403);
      for (const u of students) expect(await step(u, team, "join")).toBe(200);
      expect(await step(students[0], team, "draw")).toBe(403);
      expect(await step(teacher, team, "draw")).toBe(200);
      whole((await game(team)).players);
      const seen = (await state(teacher, team)).game;
      expect(seen).toMatchObject({ stage: "running", stops: true, playing: false, give: null, got: null, pairs: [], total: 0 });
      expect((await state(students[0], team)).game.stops).toBe(false);
      expect(await step(students[0], team, "cancel")).toBe(403);
      expect(await step(teacher, team, "cancel")).toBe(200);
      expect(await db.secretPlayer.count({ where: { userId: { in: students.map((u) => u.id) } } })).toBe(0);
      // Nobody goes on with a game that is over
      await told("off", students, 4);
    });

    it("forgets nobody when somebody leaves, is blocked or deletes their account", async () => {
      const { removeMember } = await import("@/lib/lobbies");
      const { deleteUser } = await import("@/lib/admin-delete");
      const { blockUser } = await import("@/lib/blocks");
      const { users, team } = await running([16, 16, 16, 16, 16, 16]);
      const admin = await makeUser({ isAdmin: true });
      const row = async (u: User) => (await game(team)).players.find((p) => p.userId === u.id)!;
      const [, stops, leaves, gone] = users;

      // What was done for somebody stays when another one takes over
      await db.secretPlayer.updateMany({ where: { game: { lobbyId: team.id } }, data: { deeds: ["laugh"], guessId: stops.id } });
      const left = (await row(stops)).friendId!;
      const giver = (await game(team)).players.find((p) => p.friendId === stops.id)!.userId;
      expect(await step(stops, team, "leave")).toBe(200);
      const after = (await game(team)).players;
      whole(after);
      expect(after.find((p) => p.userId === giver)!.friendId).toBe(left);
      expect(after.every((p) => p.deeds.length === 1 && p.guessId === null)).toBe(true);
      await told("drawn", [{ id: giver }], 2);

      expect((await removeMember(team.id, users[0].id, leaves.id)).status).toBe("removed");
      whole((await game(team)).players);
      await deleteUser(gone.id, admin.id);
      whole((await game(team)).players);
      expect((await game(team)).players).toHaveLength(3);

      // A block ends it between the two, and only between them
      const cut = (await game(team)).players[0];
      await blockUser(cut.friendId!, cut.userId);
      const cutUser = users.find((u) => u.id === cut.userId)!;
      expect((await state(cutUser, team)).game).toMatchObject({ playing: true, give: null });
      expect((await act(cutUser, team, { action: "parcel", id: "tea" })).status).toBe(409);
      expect((await game(team)).players.filter((p) => p.friendId === null)).toHaveLength(1);

      // The last one has nobody left to play with, and a team that closes takes its game along
      const rest = (await game(team)).players.map((p) => users.find((u) => u.id === p.userId)!);
      for (const u of rest.slice(1)) await removeMember(team.id, u.id, u.id);
      expect(await db.secretGame.count({ where: { lobbyId: team.id } })).toBe(0);
      await told("off", rest, 1);
      const alone = await makeUser();
      const small = await makeLobby([alone]);
      await act(alone, small, { action: "start", day: await inDays(2) });
      await removeMember(small.id, alone.id, alone.id);
      expect(await db.secretGame.count({ where: { lobbyId: small.id } })).toBe(0);
    });

    it("draws, warns and comes out by itself in the evening, once", async () => {
      const { secretEvening, secretHousekeeping } = await import("@/lib/secret");
      const { outAt } = await import("@/lib/secret-content");
      const evening = new Date(outAt(await inDays(0)).getTime() + 5 * 60_000);
      const yesterday = new Date(evening.getTime() - 24 * HOUR);
      await db.secretGame.deleteMany();
      const wait = async (ages: number[], days: number, createdAt = yesterday) => {
        const users = await people(ages);
        const team = await makeLobby(users);
        await db.secretGame.create({ data: { lobbyId: team.id, hostId: users[0].id, day: new Date(`${await inDays(days)}T00:00:00Z`), createdAt, players: { create: users.map((u) => ({ userId: u.id })) } } });
        return { users, team };
      };
      const [ready, few, young, dead, tomorrow, today] = [await wait([16, 16, 16], 3), await wait([16, 16], 3), await wait([16, 16, 16], 3, new Date()), await wait([16, 16], 0), await running([16, 16, 16]), await running([16, 16, 16])];
      await due(tomorrow.team, 1);
      await due(today.team, 0);
      const cared = (await game(tomorrow.team)).players[0];
      await db.secretPlayer.update({ where: { gameId_userId: { gameId: cared.gameId, userId: cared.userId } }, data: { deeds: ["laugh"] } });

      await Promise.all([secretEvening(evening), secretEvening(evening)]);
      await secretEvening(evening);
      whole((await game(ready.team)).players);
      await told("drawn", ready.users, 3);
      expect((await game(few.team)).drawnAt).toBeNull();
      expect((await game(young.team)).drawnAt).toBeNull();
      expect(await db.secretGame.count({ where: { lobbyId: dead.team.id } })).toBe(0);
      await told("off", dead.users, 2);
      // Only the two whose friend has got nothing yet
      await told("soon", tomorrow.users, 2);
      expect((await game(tomorrow.team)).shownAt).toBeNull();
      expect((await game(today.team)).shownAt).not.toBeNull();
      await told("shown", today.users, 3);

      // For a week everybody can look at it, and after a month it is gone
      await due(today.team, -7);
      expect((await state(today.users[0], today.team)).game.stage).toBe("out");
      await due(today.team, -8);
      expect((await state(today.users[0], today.team)).game).toBeNull();
      await due(today.team, -30);
      await secretHousekeeping();
      expect(await db.secretGame.count({ where: { lobbyId: today.team.id } })).toBe(1);
      await due(today.team, -31);
      await secretHousekeeping();
      expect(await db.secretGame.count({ where: { lobbyId: today.team.id } })).toBe(0);
    });
  });
});
