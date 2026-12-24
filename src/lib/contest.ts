import { Prisma } from "@/generated/prisma/client";
import { contestDays, HIT, HITS_FOR_PRIZE, lastDayOf, maxHpOf, MIN_CLASSES, prizeItem, PRIZES, SHOWN_DAYS, SMALL_CLASS, type ContestDates, type ContestPhase } from "@/lib/contest-rules";
import { prisma } from "@/lib/db";
import { eventBounds } from "@/lib/events";
import { keepAlive } from "@/lib/keep-alive";
import { mongoliaDateKey, mongoliaWeekKey } from "@/lib/mongolia-time";
import { sendPushToUsers } from "@/lib/push";
import { resolveExpiredSubmissions } from "@/lib/submissions";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Only classes that an admin has checked and that are still open */
const REAL_CLASS = { kind: "CLASSROOM", isActive: true, approvedAt: { not: null } } as const;

export interface ContestSide {
  key: string;
  /** Name of the school, or of the class when all classes come from one school */
  name: string;
  classes: { id: string; name: string }[];
  students: number;
  hits: number;
  /** Hits per student. A small class counts as SMALL_CLASS students. */
  score: number;
}

export interface ContestTable {
  hp: number;
  maxHp: number;
  bySchool: boolean;
  /** The best one first */
  sides: ContestSide[];
}

/** A student and the days (0 is the first) on which they hit the boss */
interface Hitter {
  lobbyId: string;
  userId: string;
  days: number[];
}

/** Students who were there from the beginning and did at least one quest of their class. */
async function hittersOf(contest: ContestDates, lobbyIds: string[]): Promise<Hitter[]> {
  if (lobbyIds.length === 0) return [];
  const { start, end } = eventBounds(contest);
  return prisma.$queryRaw<Hitter[]>`
    SELECT "lobbyId", "userId", array_agg("day" ORDER BY "day") AS "days"
    FROM (
      SELECT DISTINCT q."lobbyId", s."userId", (s."createdAt" + interval '8 hours')::date - ${contest.first}::date AS "day"
      FROM "QuestSubmission" s
      JOIN "Quest" q ON q."id" = s."questId"
      JOIN "LobbyMember" m ON m."lobbyId" = q."lobbyId" AND m."userId" = s."userId"
      WHERE q."lobbyId" IN (${Prisma.join(lobbyIds)})
        AND s."vetoStatus" = 'APPROVED' AND s."createdAt" >= ${start} AND s."createdAt" < ${end}
        AND m."role" = 'MEMBER' AND m."joinedAt" < ${start}
    ) hit
    GROUP BY 1, 2`;
}

/** The table as it stands at this moment, and who is behind the numbers. */
async function standings(contest: ContestDates & { id: string }, now: Date) {
  const { start } = eventBounds(contest);
  const classes = await prisma.lobby.findMany({
    where: { ...REAL_CLASS, contests: { some: { id: contest.id } } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      school: true,
      _count: {
        select: {
          // Until it begins everybody who comes in will count
          members: { where: { role: "MEMBER", ...(now >= start && { joinedAt: { lt: start } }) } },
          removals: { where: { createdAt: { gte: start } } },
        },
      },
    },
  });
  const hitters = now >= start ? await hittersOf(contest, classes.map((c) => c.id)) : [];

  const bySchool = new Set(classes.map((c) => c.school)).size > 1;
  const sides = new Map<string, ContestSide & { counted: number }>();
  for (const c of classes) {
    const key = bySchool ? c.school! : c.id;
    const side = sides.get(key) ?? { key, name: bySchool ? c.school! : c.name, classes: [], students: 0, counted: 0, hits: 0, score: 0 };
    const students = c._count.members + c._count.removals;
    side.classes.push({ id: c.id, name: c.name });
    side.students += students;
    side.counted += Math.max(SMALL_CLASS, students);
    side.hits += hitters.filter((h) => h.lobbyId === c.id).reduce((sum, h) => sum + h.days.length, 0);
    sides.set(key, side);
  }
  const all = [...sides.values()];
  const maxHp = maxHpOf(all.reduce((sum, s) => sum + s.counted, 0), contestDays(contest).length);
  const table: ContestTable = {
    maxHp,
    hp: Math.max(0, maxHp - HIT * all.reduce((sum, s) => sum + s.hits, 0)),
    bySchool,
    sides: all
      .map(({ counted, ...s }) => ({ ...s, score: s.hits / counted }))
      .sort((a, b) => b.score - a.score || b.hits - a.hits || a.name.localeCompare(b.name, "mn")),
  };
  return { table, hitters };
}

/** The first of the table, or everybody who shares the first place. Nobody wins without a single hit. */
const winnersOf = ({ sides }: ContestTable) => sides.filter((s) => s.score > 0 && s.score === sides[0].score);

export function phaseOf(contest: ContestDates & { finishedAt: Date | null }, now = new Date()): ContestPhase {
  if (contest.finishedAt) return "done";
  const today = mongoliaDateKey(now);
  return today < contest.first ? "soon" : today <= contest.last ? "live" : "counting";
}

/** The contest that one of this person's classes is in: the one that runs or comes next, or else the last result. */
export async function contestFor(userId: string, now = new Date()) {
  const mine = await prisma.lobbyMember.findMany({
    where: { userId, lobby: REAL_CLASS },
    orderBy: { joinedAt: "asc" },
    select: { lobbyId: true, role: true, joinedAt: true, lobby: { select: { name: true } } },
  });
  if (mine.length === 0) return null;
  const contests = await prisma.contest.findMany({
    where: { classes: { some: { id: { in: mine.map((m) => m.lobbyId) } } }, last: { gte: mongoliaDateKey(new Date(now.getTime() - SHOWN_DAYS * DAY_MS)) } },
    orderBy: { first: "asc" },
    include: { classes: { select: { id: true } } },
  });
  const contest = contests.find((c) => !c.finishedAt) ?? contests.at(-1);
  if (!contest) return null;

  const own = mine.filter((m) => contest.classes.some((c) => c.id === m.lobbyId));
  // A teacher can lead several classes. A student plays for the one where they are a student.
  const me = own.find((m) => m.role === "MEMBER") ?? own[0];
  const { table, hitters } = contest.result
    ? { table: contest.result as unknown as ContestTable, hitters: await hittersOf(contest, [me.lobbyId]) }
    : await standings(contest, now);
  const classmates = hitters.filter((h) => h.lobbyId === me.lobbyId);
  const today = contestDays(contest).indexOf(mongoliaDateKey(now));

  const [owned, students] = await Promise.all([
    prisma.userShopItem.findMany({ where: { userId, item: { value: { in: Object.values(PRIZES) } } }, select: { id: true, item: { select: { value: true } } } }),
    prisma.lobbyMember.count({ where: { lobbyId: me.lobbyId, role: "MEMBER" } }),
  ]);
  const { id, title, first, last } = contest;
  const winners = contest.finishedAt ? winnersOf(table).map((s) => s.key) : [];
  return {
    id,
    title,
    first,
    last,
    phase: phaseOf(contest, now),
    hp: table.hp,
    maxHp: table.maxHp,
    bySchool: table.bySchool,
    sides: table.sides.map(({ classes, ...s }) => ({
      ...s,
      classes: classes.map((c) => c.name),
      mine: classes.some((c) => own.some((m) => m.lobbyId === c.id)),
      winner: winners.includes(s.key),
    })),
    me: {
      lobbyId: me.lobbyId,
      className: me.lobby.name,
      student: me.role === "MEMBER",
      /** Somebody who came in after the first day does quests like everybody, but their hits do not count */
      late: me.role === "MEMBER" && me.joinedAt >= eventBounds(contest).start,
      days: classmates.find((h) => h.userId === userId)?.days ?? [],
      hitToday: classmates.filter((h) => h.days.includes(today)).length,
      students,
    },
    /** Purchase id by value, for the prizes that are already theirs */
    owned: Object.fromEntries(owned.map((o) => [o.item.value, o.id])),
  };
}
export type ContestView = NonNullable<Awaited<ReturnType<typeof contestFor>>>;

interface News {
  title: string;
  body: string;
}
const inApp = (type: string, ids: string[], news: News, contestId: string) => ids.map((userId) => ({ userId, type, ...news, metadata: { contestId } }));
const onPhone = (type: string, ids: string[], news: News) => sendPushToUsers(ids, { ...news, type, url: "/contest" });

const peopleOf = (contestId: string) =>
  prisma.lobbyMember.findMany({
    where: { lobby: { ...REAL_CLASS, contests: { some: { id: contestId } } }, user: { suspendedAt: null } },
    select: { userId: true, lobbyId: true, role: true },
  });

/** Tell every student and teacher of the classes. */
async function tellAll(contestId: string, type: string, news: News): Promise<string[]> {
  const ids = [...new Set((await peopleOf(contestId)).map((p) => p.userId))];
  await prisma.notification.createMany({ data: inApp(type, ids, news, contestId) });
  await onPhone(type, ids, news);
  return ids;
}

const dayWords = (key: string) => `${Number(key.slice(5, 7))}-р сарын ${Number(key.slice(8))}`;
const HOW = "Өдөрт нэг quest хийхэд л хангалттай.";

export type NewContest = { title: string; first: string; weeks: number; classIds: string[] };

/** Called by an admin. Everybody in the classes hears about it at once. */
export async function createContest({ title, first, weeks, classIds }: NewContest, now = new Date()): Promise<{ id: string } | { error: string }> {
  if (Number.isNaN(Date.parse(first)) || mongoliaWeekKey(new Date(`${first}T00:00:00+08:00`)) !== first) return { error: "Даваа гарагт эхэлнэ" };
  if (first < mongoliaWeekKey(now)) return { error: "Өнгөрсөн долоо хоногт эхлэх боломжгүй" };
  const ids = [...new Set(classIds)];
  if (ids.length < MIN_CLASSES) return { error: "Хоёроос дээш анги сонгоно уу" };
  const last = lastDayOf(first, weeks);
  const [real, busy] = await Promise.all([
    prisma.lobby.count({ where: { ...REAL_CLASS, id: { in: ids } } }),
    prisma.contest.findFirst({ where: { classes: { some: { id: { in: ids } } }, first: { lte: last }, last: { gte: first } }, select: { title: true } }),
  ]);
  if (real !== ids.length) return { error: "Зөвхөн баталсан анги орно" };
  if (busy) return { error: `Эдгээр ангийн нэг нь тэр үед «${busy.title}» тэмцээнд орсон байна` };

  const { id } = await prisma.contest.create({ data: { title, first, last, classes: { connect: ids.map((id) => ({ id })) } } });
  const begun = first <= mongoliaDateKey(now);
  keepAlive(
    tellAll(id, "contest_new", {
      title: begun ? `⚔️ ${title} эхэллээ` : `⚔️ ${title}: ${dayWords(first)}-нд эхэлнэ`,
      body: `${ids.length} анги нийлээд дөрвөн боссыг унагана. ${HOW}`,
    }),
  );
  return { id };
}

/** Write the final table, hand out the prizes and tell everybody, all of it once. */
async function finish(contest: ContestDates & { id: string; title: string; classes: { id: string }[] }, now: Date): Promise<string[]> {
  await resolveExpiredSubmissions({ lobbyIds: contest.classes.map((c) => c.id) }, 500);
  const { table, hitters } = await standings(contest, now);
  const winners = winnersOf(table);
  const beaten = table.hp === 0;
  const first = winners.map((s) => s.name).join(", ");

  const people = new Map<string, { won: boolean; frame: boolean; title: boolean }>();
  for (const { userId, lobbyId, role } of await peopleOf(contest.id)) {
    const won = winners.some((s) => s.classes.some((c) => c.id === lobbyId));
    const worked = role !== "MEMBER" || (hitters.find((h) => h.lobbyId === lobbyId && h.userId === userId)?.days.length ?? 0) >= HITS_FOR_PRIZE;
    const before = people.get(userId);
    people.set(userId, { won: won || !!before?.won, frame: (won && worked) || !!before?.frame, title: (beaten && worked) || !!before?.title });
  }

  const groups = new Map<string, { ids: string[]; news: News }>();
  for (const [id, { won, frame, title }] of people) {
    const prizes = [frame && `«${prizeItem("frame").name}» хүрээ`, title && `«${prizeItem("title").name}» цол`].filter(Boolean).join(", ");
    const key = `${won} ${prizes}`;
    const group = groups.get(key) ?? {
      ids: [],
      news: {
        title: won ? `🏆 ${first} түрүүллээ!` : beaten ? "⚔️ Дөрвөн босс уналаа!" : `${contest.title} дууслаа`,
        body: prizes ? `${prizes} чинийх боллоо. Одоо зүүгээрэй!` : won || !first ? "Дүнгээ хараарай" : `${first} түрүүллээ. Дүнгээ хараарай`,
      },
    };
    group.ids.push(id);
    groups.set(key, group);
  }

  const written = await prisma.$transaction(async (tx) => {
    // The job can run twice at the same moment
    const { count } = await tx.contest.updateMany({ where: { id: contest.id, finishedAt: null }, data: { finishedAt: now, result: table as unknown as Prisma.InputJsonValue } });
    if (count === 0) return false;
    for (const kind of ["title", "frame"] as const) {
      const ids = [...people].filter(([, p]) => p[kind]).map(([id]) => id);
      const item = await tx.shopItem.findFirst({ where: { value: PRIZES[kind] }, select: { id: true, purchases: { where: { userId: { in: ids } }, select: { userId: true } } } });
      if (!item) continue;
      const have = new Set(item.purchases.map((p) => p.userId));
      await tx.userShopItem.createMany({ data: ids.filter((id) => !have.has(id)).map((userId) => ({ userId, shopItemId: item.id })) });
    }
    await tx.notification.createMany({ data: [...groups.values()].flatMap((g) => inApp("contest_end", g.ids, g.news, contest.id)) });
    return true;
  });
  if (!written) return [];
  for (const g of groups.values()) await onPhone("contest_end", g.ids, g.news);
  return [...people.keys()];
}

/** The first morning of a contest and the morning after its last day. Returns everybody who was told something. */
export async function contestMorning(now = new Date()): Promise<string[]> {
  const today = mongoliaDateKey(now);
  const contests = await prisma.contest.findMany({
    where: { finishedAt: null, OR: [{ first: today }, { last: { lt: today } }] },
    include: { classes: { select: { id: true } } },
  });
  const told = await Promise.all(
    contests.map((c) =>
      (c.first === today
        ? tellAll(c.id, "contest_start", { title: `⚔️ ${c.title} эхэллээ`, body: `Дөрвөн босс нийлээд хүрээд ирлээ. ${HOW}` })
        : finish(c, now)
      ).catch((e) => (console.error("[contest]", c.id, e), [] as string[])),
    ),
  );
  return told.flat();
}
