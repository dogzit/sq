import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { CERT_FROM } from "@/lib/certificate-rules";

/**
 * What a new season throws away. Children come before their parents. Accounts, friends, pairs, blocks, reports and payments are not here.
 * The city of lights (CityStep) is not here either: it counts the good deeds of all seasons.
 * Things that were won in an event stay in the bag: nobody can get them again. Certificates stay too: they hang on walls.
 */
const CLEARED = [
  "submissionComment", "vetoVote", "albumPhoto", "album", "questSubmission", "quest",
  "bossClaim", "lobbyMessage", "lobbyInvite", "lobbyRemoval", "lobbyMember", "contest", "lobby", "userLocation",
  "userTriviaAnswer", "gameMatch", "userAchievement", "userShopItem", "activeEffect", "dailyCheckIn", "notification",
] as const;

export interface SeasonReport {
  season: number;
  players: number;
  quests: number;
  cleared: Record<string, number>;
}

const which = (model: (typeof CLEARED)[number]) => (model === "userShopItem" ? { where: { item: { price: { gt: 0 } } } } : {});
const count = async (db: Prisma.TransactionClient, model: (typeof CLEARED)[number]) =>
  (db[model] as unknown as { count(args: object): Promise<number> }).count(which(model));

/** What `startNewSeason` would do, without changing anything. */
export async function previewSeason(db: PrismaClient): Promise<SeasonReport> {
  const last = await db.seasonResult.aggregate({ _max: { season: true } });
  const cleared: Record<string, number> = {};
  for (const model of CLEARED) cleared[model] = await count(db, model);
  return { season: (last._max.season ?? 0) + 1, players: await db.user.count(), quests: cleared.questSubmission, cleared };
}

/**
 * Write everybody's numbers and every quest they did into the history, then put the game back to zero.
 * One transaction: either all of it happens or nothing does. Teams are removed.
 */
export async function startNewSeason(db: PrismaClient): Promise<SeasonReport> {
  const { season } = await previewSeason(db);
  return db.$transaction(
    async (tx) => {
      const players = await tx.$executeRaw`
        INSERT INTO "SeasonResult" ("id", "season", "userId", "xp", "coins", "level", "streak", "quests", "endedAt")
        SELECT gen_random_uuid()::text, ${season}, u."id", u."xp", u."coins", u."level", u."streak",
               (SELECT COUNT(*)::int FROM "QuestSubmission" s WHERE s."userId" = u."id" AND s."vetoStatus" = 'APPROVED'),
               NOW()
        FROM "User" u`;
      const quests = await tx.$executeRaw`
        INSERT INTO "PastQuest" ("id", "season", "userId", "title", "pillar", "minutes", "teamName", "caption", "status",
                                 "mediaType", "mediaUrl", "extraMediaUrls", "approveCount", "rejectCount", "xpAwarded", "doneAt", "pairId")
        SELECT s."id", ${season}, s."userId", q."title", q."pillar", q."minutes", l."name", s."caption", s."vetoStatus",
               s."mediaType", s."mediaUrl", s."extraMediaUrls",
               (SELECT COUNT(*)::int FROM "VetoVote" v WHERE v."submissionId" = s."id" AND v."verdict" = 'APPROVE'),
               (SELECT COUNT(*)::int FROM "VetoVote" v WHERE v."submissionId" = s."id" AND v."verdict" = 'REJECT'),
               s."xpAwarded", s."createdAt", q."pairId"
        FROM "QuestSubmission" s
        JOIN "Quest" q ON q."id" = s."questId"
        LEFT JOIN "Lobby" l ON l."id" = q."lobbyId"`;

      // An approved idea of a player points at the quest it became, and that quest goes away
      await tx.questTemplate.updateMany({ data: { approvedQuestId: null } });
      // Old questions were jokes between friends, some with a birthday in them. New players should not get those.
      await tx.triviaQuestion.updateMany({
        where: { creatorId: { not: null }, status: "APPROVED" },
        data: { status: "REJECTED", rejectReason: "Өмнөх улирлын асуулт. Шинэ улиралд дахин илгээж болно." },
      });
      const cleared: Record<string, number> = {};
      for (const model of CLEARED) {
        cleared[model] = (await (tx[model] as unknown as { deleteMany(args: object): Promise<{ count: number }> }).deleteMany(which(model))).count;
      }
      if (cleared.questSubmission !== quests) throw new Error(`Saved ${quests} quests but would delete ${cleared.questSubmission}. Nothing was changed.`);

      await tx.user.updateMany({
        data: {
          xp: 0, coins: 0, level: 1, streak: 0, lastStreakDate: null, lastPushupAt: null, pushupTotalReps: 0,
          equippedFrameValue: null, equippedTitle: null, isSafeMode: false, safeModeExpires: null,
        },
      });
      const done = await tx.seasonResult.findMany({ where: { season, quests: { gte: CERT_FROM }, user: { suspendedAt: null } }, select: { userId: true, quests: true } });
      await tx.notification.createMany({
        data: done.map((d) => ({ userId: d.userId, type: "season_end", title: `${season}-р улирал дууслаа`, body: `Чи ${d.quests} quest хийсэн. Нэртэй гэрчилгээ чинь бэлэн.` })),
      });
      return { season, players, quests, cleared };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}
