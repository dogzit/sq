import { prisma } from "@/lib/db";
import { isQuestTheme } from "@/lib/plans";
import { isActive } from "@/lib/plus";
import type { AiQuest, QuestBrief } from "@/lib/ai-quest";

const RECENT_DAYS = 14;

/** Database fields for a generated quest. */
export function questFields(q: AiQuest) {
  return {
    title: q.title,
    description: q.description,
    xpReward: q.rewardXP,
    coinReward: q.rewardCoins,
    difficulty: q.difficulty,
    pillar: q.pillar,
    minutes: q.minutes,
    bonusClass: q.bonusClass === "NONE" ? null : q.bonusClass,
    status: "ACTIVE" as const,
    isAiGenerated: true,
  };
}

/** What the quest writer may know about a lobby: size, classes and recent titles. No names. */
export async function lobbyBrief(lobbyId: string): Promise<QuestBrief> {
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  const [lobby, members, recent] = await Promise.all([
    prisma.lobby.findUnique({ where: { id: lobbyId }, select: { passUntil: true, questTheme: true } }),
    prisma.lobbyMember.findMany({ where: { lobbyId }, select: { characterClass: true } }),
    prisma.quest.findMany({
      where: { lobbyId, createdAt: { gte: since } },
      select: { title: true },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);
  return {
    members: Math.max(members.length, 2),
    classes: members.map((m) => m.characterClass),
    recentTitles: recent.map((q) => q.title),
    theme: lobby && isActive(lobby.passUntil) && isQuestTheme(lobby.questTheme) ? lobby.questTheme : undefined,
  };
}
