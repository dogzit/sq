import { prisma } from "@/lib/db";
import { mongoliaDateKey, mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { PILLARS, type Pillar } from "@/lib/pillars";

/** Averages are published only when at least this many people answered. */
export const MIN_GROUP = 5;
const WEEK_MS = 7 * 24 * 3600 * 1000;
const MIN_WEEKS = 12;
const MAX_WEEKS = 52;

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
      select: { userId: true, doneAt: true, approveCount: true, pillar: true, minutes: true, teamName: true },
    }),
  ]);
  return [
    ...past.map(({ doneAt, teamName, ...p }) => ({ ...p, at: doneAt, team: teamName })),
    ...current.map(({ createdAt, quest, ...s }) => ({ ...s, at: createdAt, pillar: quest.pillar, minutes: quest.minutes, team: quest.lobby?.name ?? null })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * Public totals. Every figure is counted from the database, holds no personal data,
 * and `hours` is an estimate: the planned minutes of each approved quest added up.
 */
export async function getImpact(now = new Date()) {
  const [approved, people, votes, pastVotes, pulses] = await Promise.all([
    doneQuests(),
    prisma.user.count({ where: { emailVerified: true } }),
    prisma.vetoVote.count(),
    prisma.pastQuest.aggregate({ _sum: { approveCount: true, rejectCount: true } }),
    prisma.pulseCheck.groupBy({
      by: ["week"],
      _avg: { connected: true, outsideDays: true },
      _count: { _all: true },
      orderBy: { week: "asc" },
    }),
  ]);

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
    pulse: pulses
      .filter((p) => p._count._all >= MIN_GROUP)
      .map((p) => ({
        week: p.week,
        answers: p._count._all,
        connected: Math.round((p._avg.connected ?? 0) * 10) / 10,
        outsideDays: Math.round((p._avg.outsideDays ?? 0) * 10) / 10,
      })),
    updatedAt: mongoliaDateKey(now),
  };
}

export type Impact = Awaited<ReturnType<typeof getImpact>>;
