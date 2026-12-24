import { Prisma } from "@/generated/prisma/client";
import { mongoliaDateKey, previousDateKey } from "@/lib/mongolia-time";
import { calculateLevel } from "@/lib/utils";

export { xpForLevel, calculateLevel, xpToNextLevel, levelProgress } from "@/lib/utils";

/** A Prisma client bound to an open transaction. */
export type Tx = Prisma.TransactionClient;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  STREAK — Consecutive days, resets on miss
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Returns { newStreak, lastStreakDate } */
export function updateStreak(currentStreak: number, lastStreakDate: Date | null): {
  newStreak: number;
  lastStreakDate: Date;
} {
  const today = mongoliaDateKey();
  const todayDate = new Date(today + "T00:00:00Z");

  if (!lastStreakDate) {
    return { newStreak: 1, lastStreakDate: todayDate };
  }

  const lastDate = mongoliaDateKey(lastStreakDate);

  if (lastDate === today) {
    // Already counted today — no change
    return { newStreak: currentStreak, lastStreakDate };
  }

  if (lastDate === previousDateKey(today)) {
    // Yesterday — continue streak
    return { newStreak: currentStreak + 1, lastStreakDate: todayDate };
  }

  // Missed a day — reset
  return { newStreak: 1, lastStreakDate: todayDate };
}

/** Streak XP multiplier: +1% per day, max +30% */
export function streakMultiplier(streak: number): number {
  return 1 + Math.min(streak, 30) * 0.01;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  DAILY CHECK-IN
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const MILESTONE_BONUSES: Record<number, number> = { 7: 50, 14: 100, 21: 150, 28: 200 };
const MILESTONE_XP_BONUSES: Record<number, number> = { 7: 25, 14: 50, 21: 75, 28: 100 };

/** Calculate daily check-in coin reward based on streak */
export function dailyCheckInReward(streak: number): number {
  const base = 10;
  const streakBonus = Math.min(streak, 7) * 5; // 5 per streak day, max +35
  const milestoneBonus = MILESTONE_BONUSES[streak] || 0;
  return base + streakBonus + milestoneBonus;
}

/** Calculate daily check-in XP reward based on streak */
export function dailyCheckInXpReward(streak: number): number {
  const base = 5;
  const streakBonus = Math.min(streak, 7) * 3; // 3 per streak day, max +21
  const milestoneBonus = MILESTONE_XP_BONUSES[streak] || 0;
  return base + streakBonus + milestoneBonus;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  COINS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const DIFFICULTY_COIN_BONUS: Record<string, number> = {
  EASY: 0,
  MEDIUM: 5,
  HARD: 10,
  LEGENDARY: 20,
};

/**
 * Coins paid for a quest. A quest with its own coin reward pays that amount;
 * older quests without one fall back to a share of the XP plus a difficulty bonus.
 */
export function questCoinReward(
  baseXp: number,
  difficulty: string,
  multiplier: number,
  coinReward = 0,
): number {
  if (coinReward > 0) return Math.round(coinReward * multiplier);
  const bonus = DIFFICULTY_COIN_BONUS[difficulty] || 0;
  return Math.round(baseXp * 0.3 * multiplier) + bonus;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  REWARDS — every XP change goes through addReward so `level` stays correct
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Add (or, with negative numbers, remove) XP and coins, and store the matching level.
 * Must run inside a transaction: the first update locks the row for the second.
 */
export async function addReward(
  tx: Tx,
  userId: string,
  reward: { xp?: number; coins?: number },
  extra: Prisma.UserUpdateInput = {},
): Promise<{ xp: number; level: number; coins: number }> {
  const user = await tx.user.update({
    where: { id: userId },
    data: {
      ...extra,
      xp: { increment: reward.xp ?? 0 },
      coins: { increment: reward.coins ?? 0 },
    },
    select: { xp: true, level: true, coins: true },
  });
  const xp = Math.max(0, user.xp);
  const level = calculateLevel(xp);
  if (xp !== user.xp || level !== user.level) {
    await tx.user.update({ where: { id: userId }, data: { xp, level } });
  }
  return { xp, level, coins: user.coins };
}

/** Effects do not add up: only the strongest boost and the strongest prank count. */
export function effectMultiplier(effects: { multiplier: number }[]): number {
  const all = effects.map((e) => e.multiplier);
  return Math.max(1, ...all) * Math.min(1, ...all);
}

interface AwardQuestXPParams {
  userId: string;
  quest: {
    xpReward: number;
    coinReward: number;
    difficulty: string;
    lobbyId: string | null;
    bonusClass: string | null;
    forUserId?: string | null;
  };
  /** 1.0 for full, 0.4 for no-votes expired, 0.5 for partial expired */
  xpPercentage?: number;
}

interface AwardQuestXPResult {
  xpAwarded: number;
  coinsAwarded: number;
  newLevel: number;
  newStreak: number;
}

/** Pay a completed quest. Runs inside the caller's transaction. */
export async function awardQuestXP(tx: Tx, params: AwardQuestXPParams): Promise<AwardQuestXPResult> {
  const { userId, quest, xpPercentage = 1.0 } = params;
  const now = new Date();

  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { streak: true, lastStreakDate: true },
  });
  if (!user) throw new Error("User not found");

  // Active effects are time-based and are not consumed
  const effects = await tx.activeEffect.findMany({
    where: { targetId: userId, expiresAt: { gt: now } },
  });
  let multiplier = xpPercentage * effectMultiplier(effects);

  // Character class bonus (AI-аар тогтоосон bonusClass)
  if (quest.lobbyId && quest.bonusClass) {
    const member = await tx.lobbyMember.findUnique({
      where: { userId_lobbyId: { userId, lobbyId: quest.lobbyId } },
      select: { characterClass: true },
    });
    if (member?.characterClass === quest.bonusClass) multiplier *= 1.25;
  }

  // The streak with today in it, so a streak that broke last week no longer helps
  const { newStreak, lastStreakDate } = updateStreak(user.streak, user.lastStreakDate);
  multiplier *= streakMultiplier(newStreak);

  // A personal quest pays nothing: more of them come with Plus, and money must not buy XP
  const personal = !!quest.forUserId;
  const xpAwarded = personal ? 0 : Math.round(quest.xpReward * multiplier);
  // Boosts, classes and streaks are about XP. Coins follow the votes only.
  const coinsAwarded = personal ? 0 : questCoinReward(quest.xpReward, quest.difficulty, xpPercentage, quest.coinReward);

  const { level: newLevel } = await addReward(
    tx,
    userId,
    { xp: xpAwarded, coins: coinsAwarded },
    { streak: newStreak, lastStreakDate },
  );

  if (quest.lobbyId) {
    await tx.lobbyMember.updateMany({
      where: { userId, lobbyId: quest.lobbyId },
      data: { xpInLobby: { increment: xpAwarded } },
    });
  }

  // Clear the fog of war for one hour. A new row has no real position, so it must not be shared.
  const visibleUntil = new Date(now.getTime() + 60 * 60 * 1000);
  await tx.userLocation.upsert({
    where: { userId },
    update: { visibleUntil },
    create: { userId, latitude: 0, longitude: 0, sharing: false, visibleUntil },
  });

  return { xpAwarded, coinsAwarded, newLevel, newStreak };
}
