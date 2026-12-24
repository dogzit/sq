// @vitest-environment node
//
// Calls the real route handlers against a real Postgres. Skipped unless TEST_DATABASE_URL is set:
//   docker run -d --name sq-test-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55439:5432 postgres:17-alpine
//   DATABASE_URL=postgresql://postgres:test@127.0.0.1:55439/postgres npx prisma migrate deploy
//   TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:55439/postgres npm test
import { PrismaPg } from "@prisma/adapter-pg";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient, type User } from "@/generated/prisma/client";
import { LEGAL_VERSION } from "@/lib/legal";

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

// No forecast and no AI: quests come from the hand-written pool
vi.mock("@/lib/weather", () => ({ getWeather: async () => null }));

type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;

describe.skipIf(!url)("routes against Postgres", () => {
  let db: PrismaClient;
  let n = 0;
  const HOUR = 3_600_000;
  const fromNow = (ms: number) => new Date(Date.now() + ms);

  beforeAll(() => {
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
  });

  beforeEach(() => jar.clear());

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
    const { createToken } = await import("@/lib/auth");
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
    const { createToken } = await import("@/lib/auth");
    jar.set("token", await createToken({ userId: user.id, username: user.username, sv: user.sessionVersion }));
    // Every request waits at its session check, then all continue together. They start one by one
    // because Vitest returns the real `next/headers` when a mocked module is imported in parallel.
    let open = () => {};
    hold.gate = new Promise<void>((resolve) => (open = resolve));
    const running: Promise<Response>[] = [];
    for (let i = 0; i < times; i++) {
      const arrived = new Promise<void>((resolve) => (hold.arrived = resolve));
      const req = new Request("http://test.local/api", { method: "POST", body: JSON.stringify(opts?.body ?? {}) });
      running.push((handler as Handler)(req, { params: Promise.resolve((opts?.params ?? {}) as never) }));
      await arrived;
    }
    hold.gate = null;
    open();
    const results = await Promise.all(running);
    return results.map((r) => r.status).sort();
  }

  const photo = "https://res.cloudinary.com/ours/image/upload/a.jpg";
  /** Date of birth of someone who turned `age` last month or so. */
  const birthday = (age: number) => {
    const d = new Date(Date.now() - 40 * 24 * HOUR);
    d.setUTCFullYear(d.getUTCFullYear() - age);
    return d.toISOString().slice(0, 10);
  };

  describe("accounts", () => {
    it("signs up with a code, and stops guessing after 5 tries", async () => {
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
      expect((await call(await makeUser(), search, { query: `?q=${name}` })).data.users).toHaveLength(1);
      expect(await db.guardianConsent.findUnique({ where: { userId: kid.id } })).toMatchObject({ guardianName: "Дорж", termsVersion: LEGAL_VERSION });

      expect((await say({ action: "refuse" })).data.status).toBe("REFUSED");
      expect((await call(kid, quests)).status).toBe(401);
      const { GET: profile } = await import("@/app/api/users/[username]/route");
      expect((await call(await makeUser(), profile, { params: { username: name } })).status).toBe(404);
      // After a no, another address does not help
      expect((await call(kid, again, { body: { agree: true, guardianEmail: `other-${parent}` } })).status).toBe(409);
      expect(mail.guardian.has(`other-${parent}`)).toBe(false);
    });

    it("asks older accounts for the terms, and gives children 14 days for the parent", async () => {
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

  describe("quests and votes", () => {
    const submit = async (user: User, questId: string) => {
      const { POST } = await import("@/app/api/submissions/route");
      return call(user, POST, { body: { questId, mediaUrl: photo, mediaType: "IMAGE" } });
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
      const seen = (await call(b, GET, { query })).data.locations.map((l: { userId: string }) => l.userId);
      expect(seen).toEqual([b.id]);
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
      const sent = await call(a, submit, { body: { questId: quest.id, mediaUrl: photo } });
      const body = { title: " Зун ", submissionIds: [sent.data.submission.id] };

      expect((await call(b, POST, { body })).status).toBe(400);
      const made = await call(a, POST, { body });
      expect(made.data.album).toMatchObject({ title: "Зун", coverUrl: photo });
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
      const sent = await call(a, submit, { body: { questId: quest.id, mediaUrl: photo } });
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
      await call(a, submit, { body: { questId: (await makeQuest(null)).id, mediaUrl: photo } });
      for (let i = 0; i < 2; i++) {
        const quest = await makeQuest(lobby.id, { xpReward: 300 });
        const sent = await call(a, submit, { body: { questId: quest.id, mediaUrl: photo } });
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
        data: { questId: quest.id, userId: users[0].id, mediaUrl: photo, mediaType: "IMAGE", vetoStatus: "APPROVED", vetoDeadline: new Date(), createdAt: new Date(start.getTime() - 24 * HOUR) },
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

  describe("a new season", () => {
    it("starts from zero without teams, and keeps what people did", async () => {
      const { previewSeason, startNewSeason } = await import("@/lib/season");
      const { getImpact } = await import("@/lib/impact");
      const { GET: history } = await import("@/app/api/seasons/route");
      const a = await makeUser({ xp: 900, coins: 77, level: 4, streak: 6, lastStreakDate: new Date(), equippedFrameValue: "neon-ring", pushupTotalReps: 40 });
      const b = await makeUser({ xp: 5 });
      await befriend(a, b);
      const lobby = await makeLobby([a, b]);
      const quest = await makeQuest(lobby.id, { title: "Ууланд гарах", pillar: "MOVE", minutes: 45 });
      const done = await db.questSubmission.create({
        data: { questId: quest.id, userId: a.id, mediaUrl: photo, mediaType: "IMAGE", vetoStatus: "APPROVED", approveCount: 1, vetoDeadline: new Date(), xpAwarded: 100 },
      });
      await db.questTemplate.create({ data: { title: "t", description: "d", xpReward: 10, creatorId: a.id, status: "APPROVED", approvedQuestId: quest.id } });
      await db.vetoVote.create({ data: { submissionId: done.id, voterId: b.id, verdict: "APPROVE" } });
      const before = await getImpact();
      const plan = await previewSeason(db);

      const report = await startNewSeason(db);
      expect(report).toEqual(plan);
      expect(await db.pastQuest.findUnique({ where: { id: done.id } })).toMatchObject({ season: plan.season, title: "Ууланд гарах", teamName: "Lobby", status: "APPROVED" });
      expect(await fresh(a)).toMatchObject({ xp: 0, coins: 0, level: 1, streak: 0, lastStreakDate: null, equippedFrameValue: null, pushupTotalReps: 0, passwordHash: a.passwordHash });
      expect([await db.lobby.count(), await db.quest.count(), await db.questSubmission.count(), await db.userShopItem.count()]).toEqual([0, 0, 0, 0]);
      expect(await db.friendship.count({ where: { requesterId: a.id } })).toBe(1);

      // The public numbers do not fall because the game started again
      expect(await getImpact()).toEqual(before);

      const mine = (await call(a, history)).data;
      expect(mine.seasons).toMatchObject([{ season: plan.season, xp: 900, coins: 77, level: 4, streak: 6, quests: 1 }]);
      expect(mine.quests).toMatchObject([{ title: "Ууланд гарах" }]);
      expect((await startNewSeason(db)).season).toBe(plan.season + 1);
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

      const body = { questId: quest.id, mediaUrl: photo };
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
      await call(a, submit, { body: { questId: (await makeQuest(null)).id, mediaUrl: photo } });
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
      const send = (u: User) => call(u, submit, { body: { questId: quest.id, mediaUrl: photo, mediaType: "IMAGE" } });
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
});
