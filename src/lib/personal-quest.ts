import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { mongoliaEndOfDay, mongoliaStartOfDay, mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";

export const PERSONAL_QUEST_MS = 24 * 60 * 60 * 1000;

/** One personal quest a day with Plus, one a week without it. */
export function quotaWindow(plus: boolean, now = new Date()): { since: Date; nextAt: Date } {
  if (plus) return { since: mongoliaStartOfDay(now), nextAt: new Date(mongoliaEndOfDay(now).getTime() + 1) };
  const { start, end } = weekBounds(mongoliaWeekKey(now));
  return { since: start, nextAt: end };
}

export async function personalQuota(userId: string, plus: boolean, db: Tx | typeof prisma = prisma, now = new Date()) {
  const { since, nextAt } = quotaWindow(plus, now);
  const used = await db.quest.count({ where: { forUserId: userId, createdAt: { gte: since } } });
  return { left: used === 0, nextAt };
}
