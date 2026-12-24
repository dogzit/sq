import type { Pair } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { ADULT_AGE, MIN_AGE, VISIBLE } from "@/lib/legal";
import { ageFromBirthDate, mongoliaDateKey, mongoliaStartOfDay, previousDateKey } from "@/lib/mongolia-time";
import { createNotification } from "@/lib/notifications";
import { DATE_IDEAS, deckFor, kmBetween, milestoneOn, nextMilestone, petStage, questionFor, type PairDay } from "@/lib/pair-content";

const DAY_MS = 86_400_000;
/** People this far apart in age cannot become a pair. */
export const MAX_YEARS_APART = 2;
/** A pair that ended can come back with everything it had for this long. A "no" also counts this long. */
export const KEEP_DAYS = 30;
export const ASK_DAYS = 14;
export const SPOT_MS = 2 * 60 * 60 * 1000;

export class PairError extends Error {
  constructor(message: string, readonly status = 409) {
    super(message);
  }
}

export type Side = "asker" | "partner";
type Db = Tx | typeof prisma;

const ACTIVE = { startedAt: { not: null }, endedAt: null };
const OPEN_ASK = { startedAt: null, endedAt: null };
const involves = (id: string) => ({ OR: [{ askerId: id }, { partnerId: id }] });
const between = (a: string, b: string) => ({ OR: [{ askerId: a, partnerId: b }, { askerId: b, partnerId: a }] });

export const sideOf = (pair: Pick<Pair, "askerId">, userId: string): Side => (pair.askerId === userId ? "asker" : "partner");
export const otherOf = (pair: Pick<Pair, "askerId" | "partnerId">, userId: string) => (pair.askerId === userId ? pair.partnerId : pair.askerId);
/** Read a field that each of the two has, like `askerNote` and `partnerNote`. */
const own = <T>(row: unknown, side: Side, field: string) => (row as Record<string, T>)[side + field];

/** Both ages are known, nobody is too young, no adult with a minor, and at most two years between the birthdays. */
export function agesFit(a: Date | null, b: Date | null, now = new Date()): boolean {
  const [ageA, ageB] = [ageFromBirthDate(a, now), ageFromBirthDate(b, now)];
  if (!a || !b || ageA === null || ageB === null || Math.min(ageA, ageB) < MIN_AGE) return false;
  if (ageA >= ADULT_AGE !== ageB >= ADULT_AGE) return false;
  const [older, younger] = a < b ? [a, b] : [b, a];
  const limit = new Date(older);
  limit.setUTCFullYear(limit.getUTCFullYear() + MAX_YEARS_APART);
  return younger <= limit;
}

export const activePair = (userId: string, db: Db = prisma) => db.pair.findFirst({ where: { ...ACTIVE, ...involves(userId) } });

/** Only the two people of a pair that still exists may see its dates. */
export async function isInPair(userId: string, pairId: string): Promise<boolean> {
  return (await prisma.pair.count({ where: { id: pairId, ...ACTIVE, ...involves(userId) } })) > 0;
}

/** Always in the same order, so two people who ask each other at once cannot block each other. */
async function lockBoth(tx: Tx, a: string, b: string) {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" IN (${a}, ${b}) ORDER BY "id" FOR UPDATE`;
}

/** Friends whom this person could ask. Ages stay unspoken: whoever does not fit is simply not in the list. */
async function askable(db: Db, userId: string, only?: string) {
  const [me, links] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { birthDate: true } }),
    db.friendship.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: userId }, { addresseeId: userId }] }, select: { requesterId: true, addresseeId: true } }),
  ]);
  const ids = links.map((f) => (f.requesterId === userId ? f.addresseeId : f.requesterId)).filter((id) => !only || id === only);
  const people = await db.user.findMany({
    where: { id: { in: ids }, ...VISIBLE, blocks: { none: { blockedId: userId } }, blockedBy: { none: { blockerId: userId } } },
    select: { ...PERSON, birthDate: true },
    orderBy: { displayName: "asc" },
  });
  return people.filter((p) => agesFit(me.birthDate, p.birthDate)).map(({ birthDate: _, ...p }) => p);
}

const PERSON = { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } as const;

/** Turn an open question into a pair. If the two were a pair last month, they get that one back. */
async function start(tx: Tx, ask: Pair): Promise<Pair> {
  const { askerId: a, partnerId: b } = ask;
  if ((await activePair(a, tx)) || (await activePair(b, tx))) throw new PairError("Одоогоор боломжгүй байна");
  const before = await tx.pair.findFirst({
    where: { ...between(a, b), startedAt: { not: null }, endedAt: { gt: new Date(Date.now() - KEEP_DAYS * DAY_MS) } },
    orderBy: { endedAt: "desc" },
  });
  const pair = before
    ? await tx.pair.update({ where: { id: before.id }, data: { endedAt: null } })
    : await tx.pair.update({ where: { id: ask.id }, data: { startedAt: new Date() } });
  await tx.pair.deleteMany({ where: { ...OPEN_ASK, OR: [...involves(a).OR, ...involves(b).OR] } });
  return pair;
}

/** Ask a friend. If they have already asked, this is the answer. */
export async function askPair(me: { id: string; displayName: string }, friendId: string): Promise<"asked" | "started"> {
  const result = await prisma.$transaction(async (tx) => {
    await lockBoth(tx, me.id, friendId);
    if (!(await askable(tx, me.id, friendId)).length) throw new PairError("Насаараа ойр найзаасаа л асууж болно", 403);
    if (await activePair(me.id, tx)) throw new PairError("Чи аль хэдийн хостой");
    const theirs = await tx.pair.findFirst({ where: { ...OPEN_ASK, askerId: friendId, partnerId: me.id } });
    if (theirs) {
      await start(tx, theirs);
      return "started" as const;
    }
    if (await tx.pair.count({ where: { ...OPEN_ASK, askerId: me.id } })) throw new PairError("Чи нэг хүнээс асуучихсан байна. Хариуг нь хүлээ");
    // The same words for "taken" and for "said no", so that neither is given away
    const saidNo = await tx.pair.count({ where: { askerId: me.id, partnerId: friendId, startedAt: null, endedAt: { gt: new Date(Date.now() - KEEP_DAYS * DAY_MS) } } });
    if (saidNo || (await activePair(friendId, tx))) throw new PairError("Энэ найзаасаа одоогоор асуух боломжгүй");
    await tx.pair.create({ data: { askerId: me.id, partnerId: friendId } });
    return "asked" as const;
  });
  const started = result === "started";
  createNotification({
    userId: friendId,
    type: started ? "pair_accepted" : "pair_ask",
    title: started ? "💞 Та хоёр хос боллоо!" : "💌 Чамд нэг асуулт байна",
    body: started ? `${me.displayName} бас чамаас асуужээ. Анхны болзоогоо сонгоорой` : `${me.displayName} чамтай хос болмоор байна. Хариу өгөх албагүй`,
    fromUserId: me.id,
  }).catch(() => {});
  return result;
}

export async function acceptPair(me: { id: string; displayName: string }, askId: string): Promise<void> {
  const mine = { id: askId, partnerId: me.id, ...OPEN_ASK };
  const askerId = await prisma.$transaction(async (tx) => {
    const seen = await tx.pair.findFirst({ where: mine });
    if (!seen) throw new PairError("Асуулт олдсонгүй", 404);
    await lockBoth(tx, seen.askerId, me.id);
    const ask = await tx.pair.findFirst({ where: mine });
    if (!ask) throw new PairError("Асуулт олдсонгүй", 404);
    if (!(await askable(tx, me.id, ask.askerId)).length) throw new PairError("Насаараа ойр найзтайгаа л хос болно", 403);
    await start(tx, ask);
    return ask.askerId;
  });
  createNotification({ userId: askerId, type: "pair_accepted", title: "💞 Тийм гэлээ!", body: `Чи ${me.displayName} хоёр одоо хос. Анхны болзоогоо сонгоорой`, fromUserId: me.id }).catch(() => {});
}

/** Say no, or take back your own question. The other person gets no message about it. */
export async function closeAsk(userId: string, askId: string): Promise<void> {
  const no = await prisma.pair.updateMany({ where: { id: askId, partnerId: userId, ...OPEN_ASK }, data: { endedAt: new Date() } });
  if (no.count === 0) await prisma.pair.deleteMany({ where: { id: askId, askerId: userId, ...OPEN_ASK } });
}

/** End a pair: the places are forgotten, the profile goes quiet and the frames that belong to two come off. */
async function end(tx: Tx, pair: Pair): Promise<void> {
  await tx.pair.update({
    where: { id: pair.id },
    data: { endedAt: new Date(), askerShows: false, partnerShows: false, askerSpot: null, askerSpotAt: null, partnerSpot: null, partnerSpotAt: null },
  });
  await tx.user.updateMany({ where: { id: { in: [pair.askerId, pair.partnerId] }, equippedFrameValue: { startsWith: "pair-" } }, data: { equippedFrameValue: null } });
}

export async function endPairOf(userId: string, db?: Tx): Promise<void> {
  const run = async (tx: Tx) => {
    const pair = await activePair(userId, tx);
    if (pair) await end(tx, pair);
  };
  return db ? run(db) : prisma.$transaction(run);
}

/** No longer friends, or one blocked the other: everything between the two ends, open questions as well. */
export async function endPairBetween(tx: Tx, a: string, b: string): Promise<void> {
  const pair = await tx.pair.findFirst({ where: { ...ACTIVE, ...between(a, b) } });
  if (pair) await end(tx, pair);
  await tx.pair.deleteMany({ where: { ...OPEN_ASK, ...between(a, b) } });
}

/** The active pair, or an error for the client. */
export async function myPair(userId: string, db: Db = prisma): Promise<{ pair: Pair; side: Side; otherId: string }> {
  const pair = await activePair(userId, db);
  if (!pair) throw new PairError("Чамд хос алга", 404);
  return { pair, side: sideOf(pair, userId), otherId: otherOf(pair, userId) };
}

const dayDate = (key: string) => new Date(`${key}T00:00:00Z`);

/** Write into today's page of the pair. Whoever writes anything has fed the pet. */
export async function touchToday(pair: Pair, side: Side, data: { Note?: string; Sticker?: string } = {}, db: Db = prisma): Promise<{ first: boolean }> {
  const key = mongoliaDateKey();
  const mine = { ...Object.fromEntries(Object.entries(data).map(([field, value]) => [side + field, value])), [`${side}Fed`]: true };
  const where = { pairId_day: { pairId: pair.id, day: dayDate(key) } };
  const before = await db.pairDay.findUnique({ where });
  await db.pairDay.upsert({ where, update: mine, create: { pairId: pair.id, day: dayDate(key), question: questionFor(pair.id, key), ...mine } });
  return { first: !before || !Object.keys(data).some((field) => own(before, side, field)) };
}

/** An answer is final: the other one may have read it already. */
export async function answerToday(pair: Pair, side: Side, answer: string): Promise<void> {
  await touchToday(pair, side);
  const { count } = await prisma.pairDay.updateMany({
    where: { pairId: pair.id, day: dayDate(mongoliaDateKey()), [`${side}Answer`]: null },
    data: { [`${side}Answer`]: answer },
  });
  if (count === 0) throw new PairError("Өнөөдрийн асуултад хариулчихсан байна");
}

/** Ideas that both like and have not done yet, the newest agreement first. */
async function agreed(db: Db, pair: Pair): Promise<string[]> {
  const [likes, dates] = await Promise.all([
    db.pairSwipe.findMany({ where: { pairId: pair.id, liked: true }, orderBy: { createdAt: "desc" }, select: { ideaId: true } }),
    db.quest.findMany({ where: { pairId: pair.id, OR: [{ status: "ACTIVE" }, { submissions: { some: {} } }] }, select: { ideaId: true } }),
  ]);
  const used = new Set(dates.map((q) => q.ideaId));
  const ids = likes.map((l) => l.ideaId);
  return ids.filter((id, i) => ids.indexOf(id) !== i && !used.has(id) && DATE_IDEAS.some((d) => d.id === id));
}

/** Like or pass a card. True when the other one likes it too. */
export async function swipe(pair: Pair, userId: string, ideaId: string, liked: boolean): Promise<boolean> {
  await prisma.pairSwipe.upsert({
    where: { pairId_userId_ideaId: { pairId: pair.id, userId, ideaId } },
    update: { liked, createdAt: new Date() },
    create: { pairId: pair.id, userId, ideaId, liked },
  });
  return liked && (await prisma.pairSwipe.count({ where: { pairId: pair.id, userId: otherOf(pair, userId), ideaId, liked: true } })) > 0;
}

export const DATE_DAYS = 7;

/** Make a date of an idea that both like. One a day, so that likes are not a way to print XP. */
export async function startDate(pair: Pair, ideaId: string, reward: { xp: number; coins: number; difficulty: "EASY" | "MEDIUM" | "HARD" }) {
  const idea = DATE_IDEAS.find((d) => d.id === ideaId);
  return prisma.$transaction(async (tx) => {
    // Both can tap at the same moment
    await tx.$queryRaw`SELECT "id" FROM "Pair" WHERE "id" = ${pair.id} FOR UPDATE`;
    if (!idea || !(await agreed(tx, pair)).includes(ideaId)) throw new PairError("Энэ санаа хоёуланд чинь таалагдсан байх ёстой");
    if (await tx.quest.count({ where: { pairId: pair.id, createdAt: { gte: mongoliaStartOfDay() } } })) throw new PairError("Өдөрт нэг болзоо сонгоно. Маргааш дахин сонгоорой");
    await tx.quest.updateMany({ where: { pairId: pair.id, status: "ACTIVE", submissions: { none: {} } }, data: { status: "EXPIRED" } });
    return tx.quest.create({
      data: {
        title: idea.title,
        description: idea.description,
        pillar: idea.pillar,
        minutes: idea.minutes,
        difficulty: reward.difficulty,
        xpReward: reward.xp,
        coinReward: reward.coins,
        questType: "DAILY",
        pairId: pair.id,
        ideaId,
        expiresAt: new Date(Date.now() + DATE_DAYS * DAY_MS),
      },
    });
  });
}

/** Two decimals are about one kilometre. More than that is never stored. */
export const roughSpot = (latitude: number, longitude: number) => `${latitude.toFixed(2)},${longitude.toFixed(2)}`;

const liveSpot = (pair: Pair, side: Side, now: number): { at: [number, number]; until: Date } | null => {
  const spot = own<string | null>(pair, side, "Spot");
  const since = own<Date | null>(pair, side, "SpotAt");
  if (!spot || !since || now - since.getTime() >= SPOT_MS) return null;
  const [lat, lon] = spot.split(",").map(Number);
  return { at: [lat, lon], until: new Date(since.getTime() + SPOT_MS) };
};

/** The day the counter starts from */
export const sinceKey = (pair: Pick<Pair, "metOn" | "startedAt">) => (pair.metOn ? pair.metOn.toISOString().slice(0, 10) : mongoliaDateKey(pair.startedAt ?? new Date()));

const PHOTOS = 30;
const MEMORIES = 14;

/** Everything the page of the two needs, seen from one side. */
export async function pairState(pair: Pair, userId: string, { month, day, harsh, capital }: Required<PairDay>) {
  const side = sideOf(pair, userId);
  const other: Side = side === "asker" ? "partner" : "asker";
  const now = Date.now();
  const today = mongoliaDateKey();
  const [people, days, swipes, liked, date, startedToday, live, past] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: [pair.askerId, pair.partnerId] } }, select: PERSON }),
    prisma.pairDay.findMany({ where: { pairId: pair.id }, orderBy: { day: "desc" } }),
    prisma.pairSwipe.findMany({ where: { pairId: pair.id, userId }, select: { ideaId: true, liked: true } }),
    agreed(prisma, pair),
    prisma.quest.findFirst({
      where: { pairId: pair.id, status: "ACTIVE", expiresAt: { gt: new Date(now) } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, ideaId: true, expiresAt: true, submissions: { select: { userId: true, vetoStatus: true } } },
    }),
    prisma.quest.count({ where: { pairId: pair.id, createdAt: { gte: mongoliaStartOfDay() } } }),
    prisma.questSubmission.findMany({
      where: { quest: { pairId: pair.id }, vetoStatus: "APPROVED" },
      orderBy: { createdAt: "desc" },
      select: { id: true, userId: true, mediaUrl: true, mediaType: true, createdAt: true, questId: true, quest: { select: { title: true } } },
    }),
    prisma.pastQuest.findMany({ where: { pairId: pair.id, status: "APPROVED" }, orderBy: { doneAt: "desc" }, select: { id: true, userId: true, mediaUrl: true, mediaType: true, doneAt: true, title: true } }),
  ]);
  const person = (id: string) => people.find((p) => p.id === id)!;

  const both = days.filter((d) => d.askerFed && d.partnerFed);
  const lastBoth = both[0]?.day.toISOString().slice(0, 10);
  const page = days[0]?.day.toISOString().slice(0, 10) === today ? days[0] : null;
  const say = <T>(field: string, who: Side) => (page ? own<T | null>(page, who, field) : null);
  const mine = say<string>("Answer", side);
  const theirs = say<string>("Answer", other);

  const photos = [
    ...live.map((s) => ({ id: s.id, url: s.mediaUrl, type: s.mediaType, title: s.quest.title, at: s.createdAt, mine: s.userId === userId, questId: s.questId as string | null })),
    ...past.map((s) => ({ id: s.id, url: s.mediaUrl, type: s.mediaType, title: s.title, at: s.doneAt, mine: s.userId === userId, questId: null })),
  ];
  const dateDays = new Set(photos.map((p) => mongoliaDateKey(p.at)));

  const since = sinceKey(pair);
  const spots = [liveSpot(pair, side, now), liveSpot(pair, other, now)];
  return {
    me: person(userId),
    partner: person(otherOf(pair, userId)),
    side,
    since,
    metOn: pair.metOn ? since : null,
    days: Math.max(0, Math.round((Date.parse(today) - Date.parse(since)) / DAY_MS)),
    milestone: milestoneOn(since, today),
    next: nextMilestone(since, today),
    pet: {
      kind: pair.petKind,
      name: pair.petName,
      days: both.length,
      ...petStage(both.length),
      asleep: both.length > 0 && lastBoth !== today && lastBoth !== previousDateKey(today),
      fed: { me: !!say("Fed", side), partner: !!say("Fed", other) },
    },
    today: {
      question: page?.question ?? questionFor(pair.id, today),
      mine,
      theirs: mine ? theirs : null,
      theyAnswered: !!theirs,
      note: { mine: say<string>("Note", side), theirs: say<string>("Note", other) },
      sticker: { mine: say<string>("Sticker", side), theirs: say<string>("Sticker", other) },
    },
    memories: days
      .filter((d) => d !== page && d.askerAnswer && d.partnerAnswer)
      .slice(0, MEMORIES)
      .map((d) => ({ day: d.day.toISOString().slice(0, 10), question: d.question, mine: own<string>(d, side, "Answer"), theirs: own<string>(d, other, "Answer") })),
    deck: deckFor(pair.id, swipes.map((s) => s.ideaId), { month, day, harsh, capital }).map((i) => i.id),
    /** Whether the places of the ideas are near them */
    capital,
    passed: swipes.filter((s) => !s.liked).length,
    liked,
    canStart: startedToday === 0,
    date: date && {
      id: date.id,
      title: date.title,
      ideaId: date.ideaId,
      expiresAt: date.expiresAt,
      mine: date.submissions.find((s) => s.userId === userId)?.vetoStatus ?? null,
      theirs: date.submissions.find((s) => s.userId !== userId)?.vetoStatus ?? null,
    },
    dates: dateDays.size,
    lastDate: photos.length ? Math.round((Date.parse(today) - Date.parse([...dateDays].sort().at(-1)!)) / DAY_MS) : null,
    photos: photos.slice(0, PHOTOS),
    spot: {
      mineUntil: spots[0]?.until ?? null,
      theyWait: !!spots[1],
      km: spots[0] && spots[1] ? Math.round(kmBetween(spots[0].at, spots[1].at)) : null,
    },
    shows: { me: own<boolean>(pair, side, "Shows"), partner: own<boolean>(pair, other, "Shows") },
  };
}
export type PairState = Awaited<ReturnType<typeof pairState>>;

/** What somebody without a pair sees. */
export async function singleState(userId: string) {
  const [me, friends, asks] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: PERSON }),
    askable(prisma, userId),
    prisma.pair.findMany({ where: { ...OPEN_ASK, ...involves(userId) }, orderBy: { createdAt: "desc" }, select: { id: true, askerId: true, asker: { select: PERSON }, partner: { select: PERSON } } }),
  ]);
  const sent = asks.find((a) => a.askerId === userId);
  return {
    me,
    friends,
    asks: asks.filter((a) => a.askerId !== userId && friends.some((f) => f.id === a.askerId)).map((a) => ({ id: a.id, from: a.asker })),
    asked: sent ? { id: sent.id, to: sent.partner } : null,
  };
}
export type SingleState = Awaited<ReturnType<typeof singleState>>;

/** The partner that a profile shows: only when both of them want it. */
export async function shownPartner(userId: string) {
  const pair = await prisma.pair.findFirst({ where: { ...ACTIVE, ...involves(userId), askerShows: true, partnerShows: true } });
  if (!pair) return null;
  const partner = await prisma.user.findFirst({ where: { id: otherOf(pair, userId), ...VISIBLE }, select: PERSON });
  return partner && { ...partner, days: Math.max(0, Math.round((Date.parse(mongoliaDateKey()) - Date.parse(sinceKey(pair))) / DAY_MS)) };
}

/** What `userId` wrote to `readerId` as a partner in the last month. Only for a report. */
export async function wordsToPartner(userId: string, readerId: string): Promise<string[]> {
  const pairs = await prisma.pair.findMany({
    where: { startedAt: { not: null }, ...between(userId, readerId) },
    include: { days: { where: { day: { gt: new Date(Date.now() - KEEP_DAYS * DAY_MS) } }, orderBy: { day: "desc" } } },
  });
  return pairs.flatMap((pair) =>
    pair.days.flatMap((d) => ["Note", "Answer"].map((field) => own<string | null>(d, sideOf(pair, userId), field)).filter(Boolean).map((text) => `${d.day.toISOString().slice(0, 10)}: ${text}`)),
  );
}

/** Daily: tell pairs about a round number of days, and forget what is no longer needed. */
export async function pairHousekeeping(now = new Date()): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const old = new Date(now.getTime() - SPOT_MS);
  await prisma.pair.deleteMany({ where: { OR: [{ endedAt: { lt: ago(KEEP_DAYS) } }, { ...OPEN_ASK, createdAt: { lt: ago(ASK_DAYS) } }] } });
  await prisma.pair.updateMany({ where: { askerSpotAt: { lt: old } }, data: { askerSpot: null, askerSpotAt: null } });
  await prisma.pair.updateMany({ where: { partnerSpotAt: { lt: old } }, data: { partnerSpot: null, partnerSpotAt: null } });

  const today = mongoliaDateKey(now);
  for (const pair of await prisma.pair.findMany({ where: ACTIVE })) {
    const name = milestoneOn(sinceKey(pair), today);
    if (!name) continue;
    for (const userId of [pair.askerId, pair.partnerId]) {
      // The job can run twice
      if (await prisma.notification.count({ where: { userId, type: "pair_day", createdAt: { gte: mongoliaStartOfDay(now) } } })) continue;
      await createNotification({ userId, type: "pair_day", title: `🎉 Та хоёрын ${name}!`, body: "Өнөөдөр хамтдаа нэг сайхан зүйл хийгээрэй" });
    }
  }
}
