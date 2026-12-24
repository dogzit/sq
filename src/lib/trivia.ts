import { prisma } from "@/lib/db";
import { mongoliaStartOfDay } from "@/lib/mongolia-time";

/** A few questions a day: a reason to come back tomorrow, and no pile of coins on the first evening. */
export const TRIVIA_PER_DAY = 5;
/** Every question pays the same. A player who writes one gets it too, when it is approved. */
export const TRIVIA_REWARD = { coinReward: 5, xpReward: 10 };

export async function answersLeft(userId: string): Promise<number> {
  const today = await prisma.userTriviaAnswer.count({ where: { userId, answeredAt: { gte: mongoliaStartOfDay() } } });
  return Math.max(0, TRIVIA_PER_DAY - today);
}
