import { prisma } from "@/lib/db";
import { mongoliaDateKey, mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { PILLARS, type Pillar } from "@/lib/pillars";

/** Averages are published only when at least this many people answered. */
export const MIN_GROUP = 5;
const DAY_MS = 24 * 3600 * 1000;
const WEEK_MS = 7 * DAY_MS;
const MIN_WEEKS = 12;
const MAX_WEEKS = 52;
/** Somebody kept going when they did a quest again this many days after their first one. Two answers of the survey are compared when they lie this far apart. */
export const LATER_DAYS = 28;
/** Only people who started this long ago are counted: everybody then had four more weeks to come back. */
export const WATCH_DAYS = 56;

/** Weeks to show: from the first approved quest until now, at least 12 and at most a year. */
export function weeksToShow(first: Date | null, now: Date): string[] {
  const last = weekBounds(mongoliaWeekKey(now)).start.getTime();
  const start = first ? weekBounds(mongoliaWeekKey(first)).start.getTime() : last;
  const count = Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, Math.round((last - start) / WEEK_MS) + 1));
  return Array.from({ length: count }, (_, i) => mongoliaWeekKey(new Date(last - (count - 1 - i) * WEEK_MS)));
}

/** One quest that was really done, from the season that runs now or from an earlier one. */
export interface DoneQuest {
  userId: string;
  at: Date;
  pillar: Pillar | null;
  minutes: number;
  /** The team it was done in, null for a public quest */
  team: string | null;
  approveCount: number;
  /** Null for the season that runs now */
  season: number | null;
}

/** Every approved quest ever, oldest first. The game starts each season from zero, but what people did stays counted. */
export async function doneQuests(): Promise<DoneQuest[]> {
  const [current, past] = await Promise.all([
    prisma.questSubmission.findMany({
      where: { vetoStatus: "APPROVED" },
      select: { userId: true, createdAt: true, approveCount: true, quest: { select: { pillar: true, minutes: true, lobby: { select: { name: true } } } } },
    }),
    prisma.pastQuest.findMany({
      where: { status: "APPROVED" },
      select: { userId: true, doneAt: true, approveCount: true, pillar: true, minutes: true, teamName: true, season: true },
    }),
  ]);
  return [
    ...past.map(({ doneAt, teamName, ...p }) => ({ ...p, at: doneAt, team: teamName })),
    ...current.map(({ createdAt, quest, ...s }) => ({ ...s, at: createdAt, pillar: quest.pillar, minutes: quest.minutes, team: quest.lobby?.name ?? null, season: null })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Who came back, for the people who did their very first quest in one season. */
export interface Stay {
  season: number;
  /** How many of them started long enough ago to be counted */
  people: number;
  /** How many of those kept going. Null while the group is too small to publish. */
  stayed: number | null;
  /** The day of the first number, known as soon as enough people have started */
  ready: string | null;
}

/** `done` has to be sorted, the oldest first. `current` is the number of the season that runs now. */
export function whoStayed(done: Pick<DoneQuest, "userId" | "at" | "season">[], current: number, now: Date): Stay[] {
  const people = new Map<string, { season: number; start: number; back: boolean }>();
  for (const { userId, at, season } of done) {
    const person = people.get(userId);
    if (!person) people.set(userId, { season: season ?? current, start: at.getTime(), back: false });
    else if (at.getTime() - person.start >= LATER_DAYS * DAY_MS) person.back = true;
  }
  return Array.from({ length: current }, (_, i) => {
    const started = [...people.values()].filter((p) => p.season === i + 1);
    const counted = started.filter((p) => now.getTime() - p.start >= WATCH_DAYS * DAY_MS);
    const enough = counted.length >= MIN_GROUP;
    const last = started[MIN_GROUP - 1];
    return {
      season: i + 1,
      people: counted.length,
      stayed: enough ? counted.filter((p) => p.back).length : null,
      ready: !enough && last ? mongoliaDateKey(new Date(last.start + WATCH_DAYS * DAY_MS)) : null,
    };
  });
}

export const MEASURES = ["screen", "connected", "outside"] as const;
export type Measure = (typeof MEASURES)[number];
/** The averages stay null until enough people gave a second answer. */
export type Change = { people: number; first: number | null; last: number | null };

const oneDigit = (n: number) => Math.round(n * 10) / 10;

/** Everybody compared with themselves: their first answer, and their newest one if it came at least four weeks later. */
export async function firstAndLater(): Promise<Record<Measure, Change>> {
  const rows = await prisma.$queryRaw<{ measure: Measure; people: number; first: number; last: number }[]>`
    SELECT "measure", count(*)::int AS "people", avg("first")::float8 AS "first", avg("last")::float8 AS "last"
    FROM (
      SELECT m."measure",
             (array_agg(m."value" ORDER BY p."week"))[1] AS "first",
             (array_agg(m."value" ORDER BY p."week" DESC))[1] AS "last",
             max(p."week")::date - min(p."week")::date AS "days"
      FROM "PulseCheck" p
      CROSS JOIN LATERAL (VALUES ('screen', p."screenHours"), ('connected', p."connected"), ('outside', p."outsideDays")) AS m("measure", "value")
      WHERE m."value" IS NOT NULL
      GROUP BY p."userId", m."measure"
    ) person
    WHERE "days" >= ${LATER_DAYS}::int
    GROUP BY "measure"`;
  const of = (measure: Measure): Change => {
    const row = rows.find((r) => r.measure === measure);
    const enough = !!row && row.people >= MIN_GROUP;
    return { people: row?.people ?? 0, first: enough ? oneDigit(row.first) : null, last: enough ? oneDigit(row.last) : null };
  };
  return { screen: of("screen"), connected: of("connected"), outside: of("outside") };
}

/**
 * Public totals. Every figure is counted from the database, holds no personal data,
 * and `hours` is an estimate: the planned minutes of each approved quest added up.
 */
export async function getImpact(now = new Date()) {
  const [approved, people, votes, pastVotes, ended, change, pulses] = await Promise.all([
    doneQuests(),
    prisma.user.count({ where: { emailVerified: true } }),
    prisma.vetoVote.count(),
    prisma.pastQuest.aggregate({ _sum: { approveCount: true, rejectCount: true } }),
    prisma.seasonResult.groupBy({ by: ["season"], _min: { endedAt: true }, orderBy: { season: "asc" } }),
    firstAndLater(),
    prisma.pulseCheck.groupBy({
      by: ["week"],
      _avg: { connected: true, outsideDays: true },
      _count: { _all: true },
      orderBy: { week: "asc" },
    }),
  ]);

  // A season starts when the one before it ends, and the first one with the first quest
  const ends = new Map(ended.map((s) => [s.season, s._min.endedAt]));
  const startOf = (season: number) => (season === 1 ? approved[0]?.at : ends.get(season - 1)) ?? null;
  const dayOf = (at: Date | null | undefined) => (at ? mongoliaDateKey(at) : null);

  const pillars = Object.fromEntries(PILLARS.map((p) => [p, 0])) as Record<Pillar, number>;
  const weekly = new Map(weeksToShow(approved[0]?.at ?? null, now).map((week) => [week, 0]));
  let minutes = 0;
  let friendVerified = 0;
  for (const s of approved) {
    minutes += s.minutes;
    if (s.pillar) pillars[s.pillar]++;
    // A lobby quest nobody voted on is approved when the time runs out. That is not a vote.
    if (s.team && s.approveCount > 0) friendVerified++;
    const week = mongoliaWeekKey(s.at);
    if (weekly.has(week)) weekly.set(week, weekly.get(week)! + 1);
  }

  return {
    quests: approved.length,
    friendVerified,
    hours: Math.round(minutes / 60),
    doers: new Set(approved.map((s) => s.userId)).size,
    people,
    // A team that starts again in a new season under the same name is one team
    groups: new Set(approved.flatMap((s) => s.team ?? [])).size,
    votes: votes + (pastVotes._sum.approveCount ?? 0) + (pastVotes._sum.rejectCount ?? 0),
    pillars,
    weekly: [...weekly].map(([week, count]) => ({ week, count })),
    staying: whoStayed(approved, Math.max(0, ...ends.keys()) + 1, now).map((s) => ({ ...s, from: dayOf(startOf(s.season)), to: dayOf(ends.get(s.season)) })),
    change,
    pulse: pulses
      .filter((p) => p._count._all >= MIN_GROUP)
      .map((p) => ({
        week: p.week,
        answers: p._count._all,
        connected: oneDigit(p._avg.connected ?? 0),
        outsideDays: oneDigit(p._avg.outsideDays ?? 0),
      })),
    updatedAt: mongoliaDateKey(now),
  };
}

export type Impact = Awaited<ReturnType<typeof getImpact>>;
