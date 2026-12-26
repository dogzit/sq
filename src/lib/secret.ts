import { randomInt } from "node:crypto";
import type { LobbyKind, SecretGame } from "@/generated/prisma/client";
import { OLDEST_BY_CODE, TEACHER_ONLY } from "@/lib/classroom-rules";
import { mayMeet } from "@/lib/contact";
import { prisma } from "@/lib/db";
import { eachOf } from "@/lib/each-of";
import type { Tx } from "@/lib/economy";
import { VISIBLE } from "@/lib/legal";
import { ageFromBirthDate, mongoliaDateKey, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { createNotification, notifyLobbyMembers } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { Refusal } from "@/lib/refusal";
import { KEEP_DAYS, MAX_DAYS, MIN_DAYS, MIN_PLAYERS, OUT_HOUR, SHOWN_DAYS, daysBetween, deedsFor, outAt, parcelById, shiftDay } from "@/lib/secret-content";
import { dayName } from "@/lib/time-words";

// «Нууц найз»: everybody in a team is the secret friend of one other person until the evening on which it all comes out.
//
// - Who cares for whom stays on the server until that evening. Before it, a player learns only whose secret friend they are.
// - An adult and a minor get each other only when they are close in age, like everywhere in the app. A family has no such limit.
// - In a class its teacher hands the game out and does not play in it.
// - Two people of whom one has blocked the other never get each other.
// - There is nothing to write and nothing to win: only kind things from the lists in `secret-content.ts`.

export class SecretError extends Refusal {}

type Db = Tx | typeof prisma;
type Stage = "joining" | "running" | "out";

const PERSON = { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } as const;

const dayDate = (key: string) => new Date(`${key}T00:00:00Z`);
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

/** Null when its day has come and there never were enough players */
function stageOf(game: Pick<SecretGame, "day" | "drawnAt" | "shownAt">, now = new Date()): Stage | null {
  const over = now >= outAt(dayKey(game.day));
  if (!game.drawnAt) return over ? null : "joining";
  return over || game.shownAt ? "out" : "running";
}

/** Games that a team may still see. The newest one of a team is the one that counts. */
const seen = (now = new Date()) => ({ day: { gte: dayDate(shiftDay(mongoliaDateKey(now), -SHOWN_DAYS)) } });

/** Somebody in this team, and what they may do in its game */
async function seat(userId: string, lobbyId: string, db: Db = prisma) {
  const member = await db.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId, lobbyId } },
    select: { role: true, user: { select: { birthDate: true } }, lobby: { select: { id: true, name: true, kind: true, isActive: true, _count: { select: { members: true } } } } },
  });
  if (!member?.lobby.isActive) throw new SecretError("Чи энэ багийн гишүүн биш байна", 403);
  const { id, name, kind, _count } = member.lobby;
  const classroom = kind === "CLASSROOM";
  const leads = member.role !== "MEMBER";
  return { team: { id, name, kind, members: _count.members }, leads, mayStart: leads || !classroom, mayPlay: !classroom || (ageFromBirthDate(member.user.birthDate) ?? 0) <= OLDEST_BY_CODE };
}

/** One change at a time: joining, the draw, and people who leave the team (`removeMember` locks the same row). */
function inTurn<T>(userId: string, lobbyId: string, work: (tx: Tx, me: Awaited<ReturnType<typeof seat>>, game: SecretGame | null, stage: Stage | null) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Lobby" WHERE "id" = ${lobbyId} FOR UPDATE`;
    const me = await seat(userId, lobbyId, tx);
    const game = await tx.secretGame.findFirst({ where: { lobbyId, ...seen() }, orderBy: { createdAt: "desc" } });
    return work(tx, me, game, game && stageOf(game));
  });
}

const tell = (lobbyId: string, only: string[], type: string, title: string, body: string) =>
  only.length ? notifyLobbyMembers({ lobbyId, only, type, title, body, metadata: { lobbyId } }).catch(() => {}) : undefined;
const tellOne = (lobbyId: string, userId: string, type: string, title: string, body: string, fromUserId?: string) =>
  createNotification({ userId, type, title, body, metadata: { lobbyId }, fromUserId }).catch(() => {});

const tellOff = (lobbyId: string, players: { userId: string }[], why: string) => tell(lobbyId, players.map((p) => p.userId), "secret_off", "Нууц найз энэ удаа зогслоо", why);

const when = (day: string) => `${dayName(day)}, ${OUT_HOUR}:00`;

export async function startGame(me: { id: string; displayName: string }, lobbyId: string, day: string): Promise<void> {
  const left = daysBetween(mongoliaDateKey(), day);
  if (!(left >= MIN_DAYS && left <= MAX_DAYS)) throw new SecretError("Нууц задрах өдрөө дахин сонгоорой", 400);
  const { team, mayStart, mayPlay } = await seat(me.id, lobbyId);
  if (!mayStart) throw new SecretError(TEACHER_ONLY, 403);
  // Each start is a message to the whole team
  if (!(await rateLimit(`secret-start:${lobbyId}`, { maxRequests: 3, windowMs: 24 * 60 * 60 * 1000 })).success) throw new SecretError("Өнөөдөр хангалттай эхлүүлсэн байна. Маргааш дахин оролдоорой", 429);
  await inTurn(me.id, lobbyId, async (tx, _, __, stage) => {
    if (stage === "joining" || stage === "running") throw new SecretError("Энэ багт нууц найз аль хэдийн явж байна");
    await tx.secretGame.create({ data: { lobbyId, hostId: me.id, day: dayDate(day), ...(mayPlay && { players: { create: { userId: me.id } } }) } });
  });
  notifyLobbyMembers({
    lobbyId,
    excludeUserId: me.id,
    type: "secret_start",
    title: "🎁 Нууц найз эхэллээ",
    body: `${team.name}: ${me.displayName} бүгдийг тоглоомд дуудаж байна. Нууц ${when(day)} цагт задарна`,
    metadata: { lobbyId },
  }).catch(() => {});
}

export async function joinGame(userId: string, lobbyId: string): Promise<void> {
  await inTurn(userId, lobbyId, async (tx, { mayPlay }, game, stage) => {
    if (!game || stage !== "joining") throw new SecretError("Сугалаа болчихсон байна. Дараагийн удаа амжаарай");
    if (!mayPlay) throw new SecretError("Багш тоглоомыг зохион байгуулна, өөрөө тоглохгүй", 403);
    await tx.secretPlayer.createMany({ data: { gameId: game.id, userId }, skipDuplicates: true });
  });
}

export async function leaveGame(userId: string, lobbyId: string): Promise<void> {
  await inTurn(userId, lobbyId, async (tx, _, game, stage) => {
    if (!game || (stage !== "joining" && stage !== "running")) throw new SecretError("Тоглоом дууссан байна");
    await stepOut(tx, userId, lobbyId);
  });
}

/** Whoever started it can take it back while people join. Those who lead the team can always stop it. */
export async function cancelGame(userId: string, lobbyId: string): Promise<void> {
  const { team, others } = await inTurn(userId, lobbyId, async (tx, { team, leads }, game, stage) => {
    if (!game || (stage !== "joining" && stage !== "running")) throw new SecretError("Тоглоом дууссан байна");
    if (!leads && !(stage === "joining" && game.hostId === userId)) throw new SecretError("Үүнийг багийн ахлагч хийнэ", 403);
    const others = await tx.secretPlayer.findMany({ where: { gameId: game.id, userId: { not: userId } }, select: { userId: true } });
    await tx.secretGame.delete({ where: { id: game.id } });
    return { team, others };
  });
  tellOff(lobbyId, others, `${team.name}: тоглоомыг цуцаллаа. Дараа дахин эхлүүлж болно`);
}

function shuffle<T>(items: T[]): T[] {
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

const RING_TRIES = 200;

/** Who cares for whom: everybody has one person, and nobody has themselves. Null when these people cannot be matched. */
export function drawFriends(ids: string[], fits: (giver: string, friend: string) => boolean): Map<string, string> | null {
  // One ring through all of them is the nicest: no two have each other
  for (let i = 0; i < RING_TRIES; i++) {
    const ring = shuffle(ids);
    const next = (j: number) => ring[(j + 1) % ring.length];
    if (ring.every((id, j) => id !== next(j) && fits(id, next(j)))) return new Map(ring.map((id, j) => [id, next(j)]));
  }
  // Groups that do not mix, such as two adults among minors: take any way in which everybody has somebody
  const giverOf = new Map<string, string>();
  const place = (giver: string, tried: Set<string>): boolean =>
    shuffle(ids).some((friend) => {
      if (friend === giver || tried.has(friend) || !fits(giver, friend)) return false;
      tried.add(friend);
      const other = giverOf.get(friend);
      if (other && !place(other, tried)) return false;
      giverOf.set(friend, giver);
      return true;
    });
  if (!shuffle(ids).every((giver) => place(giver, new Set()))) return null;
  return new Map([...giverOf].map(([friend, giver]) => [giver, friend]));
}

type Born = { birthDate: Date | null };
const agesFit = (kind: LobbyKind, a: Born, b: Born) => kind === "FAMILY" || mayMeet(a.birthDate, b.birthDate);
const blocksAmong = (db: Db, ids: string[]) => db.block.findMany({ where: { blockerId: { in: ids }, blockedId: { in: ids } } });

/** `alone` are players for whom nobody here is near in age: they sit this one out, so that the others can play. */
type Drawn = { players: string[]; alone: string[] } | "few" | "mix";

async function draw(tx: Tx, game: SecretGame, kind: LobbyKind): Promise<Drawn> {
  const all = await tx.secretPlayer.findMany({ where: { gameId: game.id, user: VISIBLE }, select: { userId: true, joinedAt: true, user: { select: { birthDate: true } } } });
  if (all.length < MIN_PLAYERS) return "few";
  const players = all.filter((p) => all.some((o) => o !== p && agesFit(kind, p.user, o.user)));
  const born = new Map(players.map((p) => [p.userId, p.user]));
  const ids = [...born.keys()];
  const blocked = new Set((await blocksAmong(tx, ids)).flatMap((b) => [b.blockerId + b.blockedId, b.blockedId + b.blockerId]));
  const friends = ids.length >= MIN_PLAYERS ? drawFriends(ids, (a, b) => agesFit(kind, born.get(a)!, born.get(b)!) && !blocked.has(a + b)) : null;
  if (!friends) return "mix";

  // The database is far away: two statements instead of one for each player
  await tx.secretPlayer.deleteMany({ where: { gameId: game.id } });
  await tx.secretPlayer.createMany({ data: players.map(({ userId, joinedAt }) => ({ gameId: game.id, userId, joinedAt, friendId: friends.get(userId) })) });
  await tx.secretGame.update({ where: { id: game.id }, data: { drawnAt: new Date() } });
  return { players: ids, alone: all.filter((p) => !born.has(p.userId)).map((p) => p.userId) };
}

function tellDrawn(lobbyId: string, day: string, { players, alone }: Exclude<Drawn, string>) {
  tell(lobbyId, players, "secret_drawn", "🎁 Чамд нэг найз оноогдлоо", `Хэн болохыг хараад, хэнд ч бүү хэлээрэй. Нууц ${when(day)} цагт задарна`);
  tell(lobbyId, alone, "secret_off", "Нууц найз: энэ удаа чамд таарах хүн байсангүй", "Насанд хүрсэн, хүрээгүй хүнийг бид хооронд нь тааруулдаггүй. Дараагийн удаа дахин нэгдээрэй");
}

/** Everybody gets somebody, and nobody can join any more. */
export async function drawGame(userId: string, lobbyId: string): Promise<void> {
  const { day, drawn } = await inTurn(userId, lobbyId, async (tx, { team, leads }, game, stage) => {
    if (!game || stage !== "joining") throw new SecretError("Сугалаа болчихсон байна");
    if (!leads && game.hostId !== userId) throw new SecretError("Эхлүүлсэн хүн эсвэл багийн ахлагч сугална", 403);
    const drawn = await draw(tx, game, team.kind);
    if (drawn === "few") throw new SecretError(`Сугалахад ${MIN_PLAYERS} хүн хэрэгтэй`);
    // Says nothing about who does not fit: it can be an age, and it can be a block
    if (drawn === "mix") throw new SecretError("Бүгдийг тааруулж чадсангүй. Насаараа ойр дахиад нэг хүн нэгдвэл болно");
    return { day: dayKey(game.day), drawn };
  });
  tellDrawn(lobbyId, day, drawn);
}

/** The month that decides which deeds make sense. It must not change while a game runs. */
const monthOf = (game: SecretGame) => Number(mongoliaDateKey(game.drawnAt!).slice(5, 7));

/** The game of somebody who plays in it, when it is at this point */
async function playing(userId: string, lobbyId: string, wanted: Stage) {
  const [, game] = await Promise.all([
    seat(userId, lobbyId),
    prisma.secretGame.findFirst({ where: { lobbyId, ...seen() }, orderBy: { createdAt: "desc" }, include: { players: { select: { userId: true, friendId: true } } } }),
  ]);
  const mine = game?.players.find((p) => p.userId === userId);
  if (!game || !mine || stageOf(game) !== wanted) throw new SecretError(wanted === "out" ? "Нууц хараахан задраагүй байна" : "Тоглоом одоо явагдахгүй байна");
  return { game, mine };
}

async function friendOf(userId: string, lobbyId: string) {
  const { game, mine } = await playing(userId, lobbyId, "running");
  if (!mine.friendId) throw new SecretError("Чамд одоогоор оноогдсон хүн алга");
  return { game, friendId: mine.friendId };
}

/** Something kind that they have done. Both pressing twice and a new secret friend leave it at one. */
export async function doDeed(userId: string, lobbyId: string, id: string): Promise<void> {
  const { game, friendId } = await friendOf(userId, lobbyId);
  if (!deedsFor(game.id, friendId, monthOf(game)).some((d) => d.id === id)) throw new SecretError("Ийм даалгавар алга", 404);
  const { count } = await prisma.secretPlayer.updateMany({ where: { gameId: game.id, userId: friendId, NOT: { deeds: { has: id } } }, data: { deeds: { push: id } } });
  if (count) tellOne(lobbyId, friendId, "secret_deed", "🤫 Чамд нэг сайн зүйл хийлээ", "Нууц найз чинь саяхан нэг зүйл амжуулсан. Анзаарсан уу?");
}

export async function sendParcel(userId: string, lobbyId: string, id: string): Promise<void> {
  const { game, friendId } = await friendOf(userId, lobbyId);
  if (!parcelById(id)) throw new SecretError("Ийм илгээмж алга", 404);
  const today = dayDate(mongoliaDateKey());
  const { count } = await prisma.secretPlayer.updateMany({
    where: { gameId: game.id, userId: friendId, NOT: { parcels: { has: id } }, OR: [{ parcelOn: null }, { parcelOn: { lt: today } }] },
    data: { parcels: { push: id }, parcelOn: today },
  });
  if (!count) throw new SecretError("Өдөрт нэг илгээмж явна. Маргааш дахин нэгийг сонгоорой");
  tellOne(lobbyId, friendId, "secret_parcel", "📦 Чамд нууц илгээмж ирлээ", "Нээгээд үзээрэй. Хэнээс ирснийг нь таах уу?");
}

/** They may change their mind until it is out. Nobody else sees it. */
export async function guess(userId: string, lobbyId: string, guessId: string): Promise<void> {
  const { game } = await playing(userId, lobbyId, "running");
  if (guessId === userId || !game.players.some((p) => p.userId === guessId)) throw new SecretError("Тоглож байгаа хүнээс сонгоорой", 404);
  await prisma.secretPlayer.update({ where: { gameId_userId: { gameId: game.id, userId } }, data: { guessId } });
}

const comeOut = async (game: Pick<SecretGame, "id" | "lobbyId">, now: Date): Promise<boolean> => {
  const { count } = await prisma.secretGame.updateMany({ where: { id: game.id, shownAt: null, drawnAt: { not: null } }, data: { shownAt: now } });
  if (!count) return false;
  const players = await prisma.secretPlayer.findMany({ where: { gameId: game.id }, select: { userId: true } });
  tell(game.lobbyId, players.map((p) => p.userId), "secret_shown", "🎉 Нууц задарлаа!", "Чиний нууц найз хэн байсан бэ? Ороод хараарай");
  return true;
};

/** They sit together in the afternoon of the day and do not want to wait for the evening. */
export async function showGame(userId: string, lobbyId: string): Promise<void> {
  const game = await inTurn(userId, lobbyId, async (_, { leads }, game, stage) => {
    if (!game || stage !== "running") throw new SecretError("Тоглоом одоо явагдахгүй байна");
    if (!leads && game.hostId !== userId) throw new SecretError("Эхлүүлсэн хүн эсвэл багийн ахлагч задлана", 403);
    if (dayKey(game.day) !== mongoliaDateKey()) throw new SecretError(`Нууц ${dayName(dayKey(game.day))} хүртэл хадгалагдана`);
    return game;
  });
  await comeOut(game, new Date());
}

/** One press, and their secret friend hears it */
export async function sayThanks(me: { id: string; displayName: string }, lobbyId: string): Promise<void> {
  const { game } = await playing(me.id, lobbyId, "out");
  const giver = game.players.find((p) => p.friendId === me.id);
  if (!giver) throw new SecretError("Нууц найз чинь багаас гарсан байна", 404);
  const { count } = await prisma.secretPlayer.updateMany({ where: { gameId: game.id, userId: me.id, thanked: false }, data: { thanked: true } });
  if (count) tellOne(lobbyId, giver.userId, "secret_thanks", "💛 Чамд баярлалаа гэлээ", `${me.displayName}: «Нууц найз минь, баярлалаа!»`, me.id);
}

/**
 * Somebody stops, leaves the team or deletes their account. Whoever cared for them goes on with the one they cared for,
 * so that nobody is forgotten. Without a team it counts for every game they are in.
 */
export async function stepOut(tx: Tx, userId: string, lobbyId?: string): Promise<void> {
  const seats = await tx.secretPlayer.findMany({ where: { userId, game: { lobbyId } }, include: { game: { include: { lobby: { select: { kind: true } } } } } });
  for (const { gameId, friendId, game } of seats) {
    await tx.secretPlayer.delete({ where: { gameId_userId: { gameId, userId } } });
    const stage = stageOf(game);
    if (stage !== "running" && stage !== "out") continue;

    await tx.secretPlayer.updateMany({ where: { gameId, guessId: userId }, data: { guessId: null } });
    const giver = await tx.secretPlayer.findFirst({ where: { gameId, friendId: userId }, select: { userId: true } });
    if (giver) {
      const next = stage === "running" && friendId && friendId !== giver.userId && (await mayCare(tx, game.lobby.kind, giver.userId, friendId)) ? friendId : null;
      await tx.secretPlayer.update({ where: { gameId_userId: { gameId, userId: giver.userId } }, data: { friendId: next } });
      if (next) tellOne(game.lobbyId, giver.userId, "secret_drawn", "🎁 Чамд өөр найз оноогдлоо", "Өмнөх найз чинь тоглоомоос гарсан байна. Шинэ найз чинь хэн болохыг хараарай");
    }
    if (stage !== "running") continue;
    const left = await tx.secretPlayer.findMany({ where: { gameId }, select: { userId: true } });
    if (left.length >= 2) continue;
    await tx.secretGame.delete({ where: { id: gameId } });
    tellOff(game.lobbyId, left, "Чамаас өөр тоглогч үлдсэнгүй. Дараа дахин эхлүүлж болно");
  }
}

async function mayCare(tx: Tx, kind: LobbyKind, a: string, b: string): Promise<boolean> {
  const [first, second] = await tx.user.findMany({ where: { id: { in: [a, b] } }, select: { birthDate: true } });
  return agesFit(kind, first, second) && !(await blocksAmong(tx, [a, b])).length;
}

/** One has blocked the other: from now on neither of the two is the secret friend of the other. */
export async function endSecretBetween(tx: Tx, a: string, b: string): Promise<void> {
  await tx.secretPlayer.updateMany({ where: { game: { shownAt: null }, OR: [{ userId: a, friendId: b }, { userId: b, friendId: a }] }, data: { friendId: null } });
}

/** Everything the page of the game needs, for one member of the team. */
export async function secretState(userId: string, lobbyId: string, now = new Date()) {
  const [me, game] = await Promise.all([
    seat(userId, lobbyId),
    prisma.secretGame.findFirst({
      where: { lobbyId, ...seen(now) },
      orderBy: { createdAt: "desc" },
      include: { host: { select: PERSON }, players: { orderBy: { joinedAt: "asc" }, include: { user: { select: PERSON } } } },
    }),
  ]);
  const stage = game && stageOf(game, now);
  if (!game || !stage) return { ...me, game: null };

  const today = mongoliaDateKey(now);
  const day = dayKey(game.day);
  const out = stage === "out";
  const mine = game.players.find((p) => p.userId === userId);
  const friend = mine?.friendId ? game.players.find((p) => p.userId === mine.friendId) : null;
  const giver = game.players.find((p) => p.friendId === userId);
  return {
    ...me,
    game: {
      id: game.id,
      stage,
      day,
      left: daysBetween(today, day),
      host: game.host,
      /** May draw, and may let it come out on its day */
      manages: me.leads || game.hostId === userId,
      /** May end it for everybody */
      stops: !out && (me.leads || (stage === "joining" && game.hostId === userId)),
      drawsOn: stage === "joining" ? nextDraw(game, now) : null,
      players: game.players.map((p) => p.user),
      playing: !!mine,
      /** Whose secret friend they are. It is their own secret, so it is always here. */
      give: friend
        ? { to: friend.user, deeds: deedsFor(game.id, friend.userId, monthOf(game)).map((d) => d.id), done: friend.deeds, sent: friend.parcels, sentToday: !!friend.parcelOn && dayKey(friend.parcelOn) === today }
        : null,
      got: mine && stage !== "joining"
        ? {
            /** Which ones would tell a lot about who it is. Until it is out, the number has to do. */
            deeds: mine.deeds.length,
            did: out ? mine.deeds : [],
            parcels: mine.parcels,
            guessId: mine.guessId,
            from: out ? (giver?.user ?? null) : null,
            thanked: mine.thanked,
          }
        : null,
      pairs: out ? game.players.flatMap((p) => (p.friendId ? [{ from: p.userId, to: p.friendId }] : [])) : [],
      /** Kind things of the whole team. It is counted when all is out. */
      total: out ? game.players.reduce((sum, p) => sum + p.deeds.length + p.parcels.length, 0) : 0,
    },
  };
}
export type SecretState = Awaited<ReturnType<typeof secretState>>;

/** The evening on which it draws by itself, when nobody presses the button. People have at least a day to join. */
function nextDraw(game: SecretGame, now: Date): string | null {
  const today = mongoliaDateKey(now);
  const first = shiftDay(mongoliaDateKey(game.createdAt), 1);
  const next = now < outAt(today) ? today : shiftDay(today, 1);
  const day = first > next ? first : next;
  return day < dayKey(game.day) ? day : null;
}

/** A line about the game for the home page and the page of a team, by team. */
export async function secretBriefs(userId: string, lobbyId?: string, now = new Date()) {
  const games = await prisma.secretGame.findMany({
    where: { lobbyId, lobby: { members: { some: { userId } } }, ...seen(now) },
    orderBy: { createdAt: "asc" },
    select: { id: true, lobbyId: true, day: true, drawnAt: true, shownAt: true, _count: { select: { players: true } }, players: { where: { userId }, select: { parcels: true } } },
  });
  return new Map(
    games.flatMap((g) => {
      const stage = stageOf(g, now);
      const day = dayKey(g.day);
      return stage ? [[g.lobbyId, { id: g.id, stage, day, left: daysBetween(mongoliaDateKey(now), day), count: g._count.players, playing: g.players.length > 0, parcels: g.players[0]?.parcels.length ?? 0 }] as const] : [];
    }),
  );
}
export type SecretBrief = NonNullable<ReturnType<Awaited<ReturnType<typeof secretBriefs>>["get"]>>;

/** Every evening at eight: what is due comes out, teams that wait are drawn, and whoever has done nothing yet hears that tomorrow is the day. */
export async function secretEvening(now = new Date()): Promise<{ out: number; drawn: number }> {
  const tomorrow = shiftDay(mongoliaDateKey(now), 1);
  const done = { out: 0, drawn: 0 };
  const games = await prisma.secretGame.findMany({ where: { shownAt: null }, include: { lobby: { select: { kind: true } }, players: { select: { userId: true, friendId: true, deeds: true, parcels: true } } } });
  await eachOf(games, async ({ lobby, players, ...game }) => {
    const stage = stageOf(game, now);
    const day = dayKey(game.day);
    if (!stage) {
      const { count } = await prisma.secretGame.deleteMany({ where: { id: game.id } });
      if (count) tellOff(game.lobbyId, players, `Сугалахад ${MIN_PLAYERS} хүн хэрэгтэй. Дараагийн удаа бүгдээрээ амжаарай`);
    } else if (stage === "out") {
      if (await comeOut(game, now)) done.out++;
    } else if (stage === "joining") {
      if (game.createdAt >= mongoliaStartOfDay(now)) return;
      const drawn = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Lobby" WHERE "id" = ${game.lobbyId} FOR UPDATE`;
        const still = await tx.secretGame.findFirst({ where: { id: game.id, drawnAt: null } });
        return still && draw(tx, still, lobby.kind);
      });
      if (!drawn || typeof drawn === "string") return;
      done.drawn++;
      tellDrawn(game.lobbyId, day, drawn);
    } else if (day === tomorrow) {
      const forgotten = new Set(players.filter((p) => !p.deeds.length && !p.parcels.length).map((p) => p.userId));
      const late = players.filter((p) => p.friendId && forgotten.has(p.friendId)).map((p) => p.userId);
      // The job can be started twice in the same hour
      if (late.length && (await rateLimit(`secret-soon:${game.id}`, { maxRequests: 1, windowMs: 20 * 60 * 60 * 1000 })).success) {
        tell(game.lobbyId, late, "secret_soon", "⏳ Маргааш орой нууц задарна", "Чиний найзад одоохондоо юу ч ирээгүй байна. Нэг жижигхэн зүйл амжуулаарай");
      }
    }
  });
  return done;
}

/** Daily: games that are long over are forgotten, with everything that was done in them. */
export async function secretHousekeeping(now = new Date()): Promise<void> {
  await prisma.secretGame.deleteMany({ where: { day: { lt: dayDate(shiftDay(mongoliaDateKey(now), -KEEP_DAYS)) } } });
}
