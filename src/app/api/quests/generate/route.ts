import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { mongoliaEndOfDay, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { generateDailyQuestBatch, type AiQuest } from "@/lib/ai-quest";

const QUESTS_PER_REQUEST = 3;
/** Daily cap per lobby, counting the 5 that the morning cron adds. Each one costs an AI call. */
const MAX_AI_QUESTS_PER_DAY = 14;

export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await request.json().catch(() => ({}));
  if (typeof lobbyId !== "string" || !lobbyId) {
    return NextResponse.json({ error: "lobbyId шаардлагатай" }, { status: 400 });
  }

  // Зөвхөн lobby-ийн гишүүн л generate хийж чадна
  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: "Та энэ lobby-д гишүүн биш байна" }, { status: 403 });
  }

  const createdToday = await prisma.quest.count({
    where: { lobbyId, isAiGenerated: true, createdAt: { gte: mongoliaStartOfDay() } },
  });
  if (createdToday >= MAX_AI_QUESTS_PER_DAY) {
    return NextResponse.json(
      { error: "Өнөөдрийн AI quest-ийн хязгаар дууссан. Маргааш дахин оролдоно уу" },
      { status: 429 },
    );
  }

  const quests = await generateDailyQuestBatch(QUESTS_PER_REQUEST);
  if (quests.length === 0) {
    return NextResponse.json(
      { error: "AI quest үүсгэж чадсангүй" },
      { status: 502 },
    );
  }

  const endOfDay = mongoliaEndOfDay();

  const created = await prisma.$transaction(
    quests.map((q: AiQuest) =>
      prisma.quest.create({
        data: {
          title: q.title,
          description: q.description,
          xpReward: q.rewardXP,
          coinReward: q.rewardCoins,
          difficulty: q.difficulty,
          questType: "DAILY",
          status: "ACTIVE",
          expiresAt: endOfDay,
          lobbyId,
          isAiGenerated: true,
          bonusClass: q.bonusClass === "NONE" ? null : q.bonusClass,
        },
      }),
    ),
  );

  return NextResponse.json({ quests: created }, { status: 201 });
}
