import { prisma } from "@/lib/db";
import { isQuestTheme } from "@/lib/plans";
import { isActive } from "@/lib/plus";
import { generateQuests, type AiQuest, type QuestBrief } from "@/lib/ai-quest";
import { mongoliaEndOfDay, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { PILLARS } from "@/lib/pillars";
import { getDayContext } from "@/lib/quest-context";
import { rateLimit } from "@/lib/rate-limit";
import { CAPITAL } from "@/lib/towns";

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

export const QUESTS_PER_LOBBY = 5;

/**
 * Fill today's board of a lobby up to five open quests and say how many were added.
 * Quests that members asked for earlier today count too.
 */
export async function fillDailyQuests(lobbyId: string, { ai, more = 0 }: { ai: boolean; more?: number }): Promise<number> {
  const now = new Date();
  const open = await prisma.quest.count({
    where: { lobbyId, eventId: null, questType: "DAILY", status: "ACTIVE", expiresAt: { gt: now }, createdAt: { gte: mongoliaStartOfDay(now) } },
  });
  const missing = more || QUESTS_PER_LOBBY - open;
  if (missing <= 0) return 0;
  const quests = await generateQuests(missing, await lobbyBrief(lobbyId), { ai });
  const { count } = await prisma.quest.createMany({
    data: quests.map((q) => ({ ...questFields(q), questType: "DAILY" as const, expiresAt: mongoliaEndOfDay(now), lobbyId })),
  });
  return count;
}

export const PUBLIC_PER_DAY = 3;
/** A daily quest for everybody: of no team, no single person, no pair and no event. */
export const PUBLIC = { lobbyId: null, forUserId: null, pairId: null, eventId: null };

/**
 * Three quests a day for everybody, so that somebody without a team has something to do as well.
 * One of them is always a good deed: everybody can light a window of the city (city-rules.ts) every day.
 * No friend checks the photo, so they pay half. From the hand-written pool: no AI bill.
 */
export async function fillPublicQuests(): Promise<number> {
  const now = new Date();
  const recent = await prisma.quest.findMany({
    where: { ...PUBLIC, createdAt: { gte: new Date(now.getTime() - RECENT_DAYS * 24 * 60 * 60 * 1000) } },
    select: { title: true, createdAt: true, isAiGenerated: true, pillar: true },
  });
  const today = recent.filter((q) => q.isAiGenerated && q.createdAt >= mongoliaStartOfDay(now));
  if (today.length >= PUBLIC_PER_DAY) return 0;
  // Many people can open the page in the same second
  if (!(await rateLimit("public-quests", { maxRequests: 1, windowMs: 60_000 })).success) return 0;

  // One list for the whole country, so it has to suit the coldest town where somebody plays
  const towns = await prisma.user.findMany({
    where: { town: { not: null }, lastActiveAt: { gte: new Date(now.getTime() - RECENT_DAYS * 24 * 60 * 60 * 1000) } },
    select: { town: true },
    distinct: ["town"],
  });
  const ctx = await getDayContext([CAPITAL.id, ...towns.map((t) => t.town)], now);
  const brief = { members: 1, maxMinutes: 60, recentTitles: recent.map((q) => q.title), ctx };
  const kind = today.some((q) => q.pillar === "KIND") ? 0 : 1;
  const quests = [
    ...(await generateQuests(kind, { ...brief, pillars: ["KIND"] }, { ai: false })),
    ...(await generateQuests(PUBLIC_PER_DAY - today.length - kind, { ...brief, pillars: PILLARS.filter((p) => p !== "KIND") }, { ai: false })),
  ];
  const { count } = await prisma.quest.createMany({
    data: quests.map((q) => ({
      ...questFields(q),
      xpReward: Math.round(q.rewardXP / 2),
      coinReward: Math.round(q.rewardCoins / 2),
      questType: "DAILY" as const,
      expiresAt: mongoliaEndOfDay(now),
    })),
  });
  return count;
}

/** What the quest writer may know about a lobby: size, classes, the weather where they live and recent titles. No names. */
export async function lobbyBrief(lobbyId: string): Promise<QuestBrief> {
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  const [lobby, members, recent] = await Promise.all([
    prisma.lobby.findUnique({ where: { id: lobbyId }, select: { kind: true, passUntil: true, questTheme: true } }),
    prisma.lobbyMember.findMany({ where: { lobbyId }, select: { characterClass: true, user: { select: { town: true } } } }),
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
    towns: members.map((m) => m.user.town),
    recentTitles: recent.map((q) => q.title),
    theme: lobby && isActive(lobby.passUntil) && isQuestTheme(lobby.questTheme) ? lobby.questTheme : undefined,
    classroom: lobby?.kind === "CLASSROOM",
    family: lobby?.kind === "FAMILY",
  };
}
