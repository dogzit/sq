import { JURY } from "@/lib/classroom-rules";
import { prisma } from "@/lib/db";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";

/** Quests that people outside the team may see when a friend did them. What happens in a class or a family stays there. */
export const FRIENDS_MAY_SEE = { OR: [{ lobbyId: null }, { lobby: { kind: "TEAM" as const } }] };

/** Is this person a teacher of this classroom? The leader of a team of friends has none of these powers. */
export async function teaches(userId: string, lobbyId: string | null): Promise<boolean> {
  if (!lobbyId) return false;
  return (await prisma.lobbyMember.count({ where: { userId, lobbyId, role: { not: "MEMBER" }, lobby: { kind: "CLASSROOM" } } })) > 0;
}

/** People who opened the link of the class and are not in yet: a sign-up without its code, or a parent who has not answered. */
export async function onTheirWay(code: string): Promise<number> {
  const [signups, waiting] = await Promise.all([
    prisma.pendingSignup.count({ where: { joinCode: code } }),
    prisma.user.count({ where: { joinCode: code, suspendedAt: null } }),
  ]);
  return signups + waiting;
}

/** Who is asked to look at a photo in a class: a few of those who came by lately, others each time. */
export async function pickJury(lobbyId: string, authorId: string): Promise<string[]> {
  const mates = await prisma.lobbyMember.findMany({
    where: { lobbyId, userId: { not: authorId } },
    orderBy: { user: { lastActiveAt: "desc" } },
    take: JURY * 3,
    select: { userId: true },
  });
  return mates
    .map(({ userId }) => ({ userId, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .slice(0, JURY)
    .map((m) => m.userId);
}

export interface ClassRank {
  id: string;
  name: string;
  school: string | null;
  /** How many of them did at least one quest of the class this week */
  people: number;
  quests: number;
  members: number;
  beaten: boolean;
}

/**
 * The classes of this week. The one where the most people did something comes first: a single busy
 * student cannot win it, and the quiet ones count as much as everybody else.
 */
export async function rankClasses(now = new Date()): Promise<ClassRank[]> {
  const week = mongoliaWeekKey(now);
  const { start, end } = weekBounds(week);
  const rows = await prisma.$queryRaw<ClassRank[]>`
    SELECT l."id", l."name", l."school",
      count(DISTINCT s."userId")::int AS "people",
      count(s."id")::int AS "quests",
      (SELECT count(*)::int FROM "LobbyMember" m WHERE m."lobbyId" = l."id") AS "members",
      coalesce(l."bossBeatenWeek" = ${week}, false) AS "beaten"
    FROM "Lobby" l
    LEFT JOIN "Quest" q ON q."lobbyId" = l."id"
    LEFT JOIN "QuestSubmission" s ON s."questId" = q."id" AND s."vetoStatus" = 'APPROVED' AND s."createdAt" >= ${start} AND s."createdAt" < ${end}
    WHERE l."kind" = 'CLASSROOM' AND l."approvedAt" IS NOT NULL AND l."isActive"
    GROUP BY l."id"
    ORDER BY "people" DESC, "quests" DESC, l."approvedAt" ASC
    LIMIT 50`;
  return rows;
}
