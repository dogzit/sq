import { mongoliaDateKey, previousDateKey } from "@/lib/mongolia-time";

/** Is the streak still going? It is lost when a whole day in Mongolia passed without it. */
export const streakAlive = (lastStreakDate: Date | null, now = new Date()): boolean =>
  !!lastStreakDate && mongoliaDateKey(lastStreakDate) >= previousDateKey(mongoliaDateKey(now));

/**
 * The streak as it stands today. The stored number stays as it was after a miss,
 * because it can still be rescued for a few days.
 */
export const liveStreak = (user: { streak: number; lastStreakDate: Date | null }, now = new Date()): number =>
  streakAlive(user.lastStreakDate, now) ? user.streak : 0;
