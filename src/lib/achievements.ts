import { prisma } from "@/lib/db";
import { PILLARS } from "@/lib/pillars";

/**
 * Check achievements and create UserAchievement rows as **unclaimed**.
 * Rewards are NOT granted here — the user must call the claim endpoint.
 */
export async function checkAchievements(userId: string, context: {
  questCompleted?: boolean;
  isEmergencyQuest?: boolean;
  votesCast?: number;
  lobbiesJoined?: number;
  coinsSpent?: number;
  newLevel?: number;
  newStreak?: number;
  profileCompleted?: boolean;
  triviaCorrect?: boolean;
  bossClaimed?: boolean;
  friendAdded?: boolean;
  gameWon?: boolean;
  /** One of their own quests or questions was approved. */
  authored?: boolean;
}) {
  const unlocked: string[] = [];

  // Get all achievements and user's existing unlocks
  const [allAchievements, userAchievements] = await Promise.all([
    prisma.achievement.findMany(),
    prisma.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true },
    }),
  ]);

  const unlockedIds = new Set(userAchievements.map((ua) => ua.achievementId));
  const achievementMap = new Map(allAchievements.map((a) => [a.key, a]));

  async function tryUnlock(key: string) {
    const ach = achievementMap.get(key);
    if (!ach || unlockedIds.has(ach.id)) return;

    // Two checks can run at once; the unique row decides which one unlocked it
    const { count } = await prisma.userAchievement.createMany({
      data: [{ userId, achievementId: ach.id, claimed: false, claimedAt: null }],
      skipDuplicates: true,
    });
    unlockedIds.add(ach.id);
    if (count > 0) unlocked.push(key);
  }

  // First Quest, the number of quests, and what they were good for
  if (context.questCompleted) {
    const done = await prisma.questSubmission.findMany({
      where: { userId, vetoStatus: "APPROVED" },
      select: { quest: { select: { pillar: true } } },
    });
    if (done.length >= 1) await tryUnlock("first_quest");
    if (done.length >= 10) await tryUnlock("quests_10");
    if (done.length >= 50) await tryUnlock("quests_50");
    if (done.length >= 200) await tryUnlock("quests_200");
    const pillars = done.map((s) => s.quest.pillar);
    if (PILLARS.every((p) => pillars.includes(p))) await tryUnlock("all_pillars");
    if (pillars.filter((p) => p === "KIND").length >= 10) await tryUnlock("kind_10");
  }

  // Beaten bosses
  if (context.bossClaimed) {
    const bosses = await prisma.bossClaim.count({ where: { userId } });
    if (bosses >= 1) await tryUnlock("boss_1");
    if (bosses >= 4) await tryUnlock("boss_4");
  }

  // Friends
  if (context.friendAdded) {
    const friends = await prisma.friendship.count({
      where: { status: "ACCEPTED", OR: [{ requesterId: userId }, { addresseeId: userId }] },
    });
    if (friends >= 5) await tryUnlock("friends_5");
  }

  // Games
  if (context.gameWon) {
    const wins = await prisma.gameMatch.count({ where: { winnerId: userId } });
    if (wins >= 5) await tryUnlock("game_wins_5");
  }

  if (context.authored) await tryUnlock("author");

  // Emergency Hero
  if (context.isEmergencyQuest) {
    await tryUnlock("emergency");
  }

  // Streak achievements
  if (context.newStreak !== undefined) {
    if (context.newStreak >= 7) await tryUnlock("streak_7");
    if (context.newStreak >= 30) await tryUnlock("streak_30");
  }

  // Level achievements
  if (context.newLevel !== undefined) {
    if (context.newLevel >= 10) await tryUnlock("level_10");
  }

  // Voter achievements
  if (context.votesCast !== undefined) {
    const totalVotes = await prisma.vetoVote.count({ where: { voterId: userId } });
    if (totalVotes >= 10) await tryUnlock("voter_10");
    if (totalVotes >= 50) await tryUnlock("voter_50");
  }

  // Social Butterfly (3 lobbies)
  if (context.lobbiesJoined !== undefined) {
    const lobbyCount = await prisma.lobbyMember.count({ where: { userId } });
    if (lobbyCount >= 3) await tryUnlock("social_3");
  }

  // Big Spender (1000 coins spent)
  if (context.coinsSpent !== undefined) {
    // We track total spent as sum of all purchases
    const totalSpent = await prisma.userShopItem.findMany({
      where: { userId },
      include: { item: { select: { price: true } } },
    });
    const spent = totalSpent.reduce((sum, p) => sum + p.item.price, 0);
    if (spent >= 1000) await tryUnlock("big_spender");
  }

  // Trivia King (10 correct answers)
  if (context.triviaCorrect) {
    const correct = await prisma.userTriviaAnswer.count({ where: { userId, isCorrect: true } });
    if (correct >= 10) await tryUnlock("trivia_perfect");
  }

  // Profile completed
  if (context.profileCompleted) {
    await tryUnlock("profile_complete");
  }

  return unlocked;
}
