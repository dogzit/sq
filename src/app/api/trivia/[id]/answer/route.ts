import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isUniqueViolation } from "@/lib/db-errors";
import { checkAchievements } from "@/lib/achievements";
import { addReward } from "@/lib/economy";
import { keepAlive } from "@/lib/keep-alive";
import { answersLeft } from "@/lib/trivia";

/** The author earns this for every correct answer to their question. */
const CREATOR_COINS = 1;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { id } = await params;
  const { selectedIndex } = await req.json().catch(() => ({}));

  if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
    return NextResponse.json({ error: "Сонголт буруу байна" }, { status: 400 });
  }

  const existing = await prisma.userTriviaAnswer.findUnique({
    where: { userId_questionId: { userId: user.id, questionId: id } },
  });
  if (existing) {
    return NextResponse.json({ error: "Та энэ асуултанд хариулсан байна" }, { status: 409 });
  }
  if ((await answersLeft(user.id)) === 0) {
    return NextResponse.json({ error: "Өнөөдрийн асуултууд дууссан. Маргааш шинэ нь ирнэ" }, { status: 429 });
  }

  const question = await prisma.triviaQuestion.findUnique({
    where: { id },
    select: { correctIndex: true, coinReward: true, xpReward: true, creatorId: true, status: true },
  });
  if (!question) return NextResponse.json({ error: "Асуулт олдсонгүй" }, { status: 404 });
  if (question.status !== "APPROVED") {
    return NextResponse.json({ error: "Асуулт батлагдаагүй байна" }, { status: 403 });
  }
  if (question.creatorId === user.id) {
    return NextResponse.json({ error: "Өөрийнхөө асуултанд хариулж болохгүй" }, { status: 403 });
  }

  const isCorrect = selectedIndex === question.correctIndex;
  const coinsEarned = isCorrect ? question.coinReward : 0;
  // MAGE players (in any lobby) learn faster: +25% XP
  const isMage =
    isCorrect &&
    (await prisma.lobbyMember.count({ where: { userId: user.id, characterClass: "MAGE" } })) > 0;
  const xpEarned = isCorrect ? Math.round(question.xpReward * (isMage ? 1.25 : 1)) : 0;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.userTriviaAnswer.create({
        data: {
          userId: user.id,
          questionId: id,
          selectedIndex,
          isCorrect,
          coinsEarned,
          xpEarned,
        },
      });
      if (isCorrect) {
        const rewards = [
          { userId: user.id, amount: { xp: xpEarned, coins: coinsEarned } },
          ...(question.creatorId ? [{ userId: question.creatorId, amount: { xp: 0, coins: CREATOR_COINS } }] : []),
        ];
        // Always lock users in the same order, so two people answering each other cannot deadlock
        rewards.sort((a, b) => (a.userId < b.userId ? -1 : 1));
        for (const r of rewards) await addReward(tx, r.userId, r.amount);
      }
    });
  } catch (e) {
    // Unique (userId, questionId) → another concurrent answer landed first.
    if (isUniqueViolation(e)) {
      return NextResponse.json({ error: "Та энэ асуултанд хариулсан байна" }, { status: 409 });
    }
    throw e;
  }
  if (isCorrect) keepAlive(checkAchievements(user.id, { triviaCorrect: true }));

  return NextResponse.json({
    isCorrect,
    correctIndex: question.correctIndex,
    coinsEarned,
    xpEarned,
  });
}
