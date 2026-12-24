import { blockedEitherWay } from "@/lib/blocks";
import { strength } from "@/lib/boss";
import { bossOfWeek, type BossId, type BossInfo } from "@/lib/bosses";
import { prisma } from "@/lib/db";
import { mongoliaMonthKey, mongoliaWeekKey, monthBounds, weekBounds } from "@/lib/mongolia-time";
import { isPillar, type Pillar } from "@/lib/pillars";
import { dressBoss } from "@/lib/plans";
import { isActive } from "@/lib/plus";

/** How many weeks back the cards go */
const WEEKS = 8;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** More photos than this do not fit on a wall anybody looks at */
const WALL = 60;

/** One week of a team or of one person, for a card that can be shown to strangers: numbers only, no names and no photos. */
export interface WeekRecap {
  week: string;
  quests: number;
  /** Planned minutes of the approved quests added up. An estimate, like the hours on the impact page. */
  minutes: number;
  people: number;
  pillars: Partial<Record<Pillar, number>>;
  boss: { id: BossId; name: string; beaten: boolean; says: string };
}

/** A boss that still stands complains about phones that lie still. */
const words = ({ id, name, taunts }: BossInfo) => ({ id, name, says: taunts[1] });

/** The last weeks in which something was done, newest first: for this person and for each of their teams. */
export async function getRecap(userId: string, now = new Date()) {
  const since = new Date(weekBounds(mongoliaWeekKey(now)).start.getTime() - (WEEKS - 1) * WEEK_MS);
  const teams = await prisma.lobby.findMany({
    where: { isActive: true, members: { some: { userId } } },
    select: { id: true, name: true, kind: true, passUntil: true, bossLook: true, members: { select: { joinedAt: true } } },
    orderBy: { createdAt: "asc" },
  });
  const rows = await prisma.questSubmission.findMany({
    where: { vetoStatus: "APPROVED", createdAt: { gte: since }, OR: [{ userId }, { quest: { lobbyId: { in: teams.map((t) => t.id) } } }] },
    select: { userId: true, createdAt: true, quest: { select: { lobbyId: true, pillar: true, minutes: true, xpReward: true } } },
  });

  const weeksOf = (mine: typeof rows, bossOf: (week: string, done: typeof rows) => WeekRecap["boss"]): WeekRecap[] => {
    const weeks = new Map<string, typeof rows>();
    for (const r of mine) {
      const week = mongoliaWeekKey(r.createdAt);
      weeks.set(week, [...(weeks.get(week) ?? []), r]);
    }
    return [...weeks]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([week, done]) => {
        const pillars: WeekRecap["pillars"] = {};
        for (const { quest } of done) if (isPillar(quest.pillar)) pillars[quest.pillar] = (pillars[quest.pillar] ?? 0) + 1;
        return {
          week,
          quests: done.length,
          minutes: done.reduce((sum, r) => sum + r.quest.minutes, 0),
          people: new Set(done.map((r) => r.userId)).size,
          pillars,
          boss: bossOf(week, done),
        };
      });
  };

  const groups = teams.map((t) => ({
    id: t.id,
    name: t.name,
    weeks: weeksOf(rows.filter((r) => r.quest.lobbyId === t.id), (week, done) => {
      const boss = dressBoss(bossOfWeek(week), isActive(t.passUntil, now) ? t.bossLook : null);
      return { ...words(boss), beaten: done.reduce((sum, r) => sum + r.quest.xpReward, 0) >= strength(t, weekBounds(week).start) };
    }),
  }));
  const me = weeksOf(rows.filter((r) => r.userId === userId), (week) => ({
    ...words(bossOfWeek(week)),
    beaten: groups.some((g) => g.weeks.some((w) => w.week === week && w.boss.beaten)),
  }));
  return { me, teams: groups };
}
export type Recap = Awaited<ReturnType<typeof getRecap>>;

/**
 * The approved photos of one month, oldest first: of a team, or of this person when there is no team.
 * Dates belong to two people and a personal quest may come from a bad day, so neither hangs here.
 */
export async function monthPhotos(userId: string, lobbyId: string | null, month: string) {
  const { start, end } = monthBounds(month);
  const theirs = lobbyId
    ? { quest: { lobbyId }, user: { suspendedAt: null, lobbyMembers: { some: { lobbyId } } }, userId: { notIn: await blockedEitherWay(userId) } }
    : { quest: { forUserId: null, pairId: null }, userId };
  const [photos, first] = await Promise.all([
    prisma.questSubmission.findMany({
      where: { vetoStatus: "APPROVED", createdAt: { gte: start, lt: end }, ...theirs },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: WALL,
      select: {
        id: true,
        userId: true,
        mediaUrl: true,
        mediaType: true,
        createdAt: true,
        quest: { select: { title: true, pillar: true, minutes: true } },
        user: { select: { displayName: true } },
      },
    }),
    prisma.questSubmission.findFirst({ where: { vetoStatus: "APPROVED", ...theirs }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ]);
  return {
    month,
    /** The month of the first photo: there is nothing to see before it */
    from: first ? mongoliaMonthKey(first.createdAt) : null,
    photos: photos.reverse().map((p) => ({
      id: p.id,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      at: p.createdAt,
      title: p.quest.title,
      pillar: p.quest.pillar,
      minutes: p.quest.minutes,
      by: p.user.displayName,
      mine: p.userId === userId,
    })),
  };
}
export type MonthPhotos = Awaited<ReturnType<typeof monthPhotos>>;
