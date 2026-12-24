import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import {
  updateStreak,
  dailyCheckInReward,
  dailyCheckInXpReward,
  addReward,
} from "@/lib/economy";
import { checkAchievements } from "@/lib/achievements";
import { isUniqueViolation } from "@/lib/db-errors";
import { keepAlive } from "@/lib/keep-alive";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { liveStreak } from "@/lib/streak";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  // Get full user with streak + xp data
  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { streak: true, lastStreakDate: true },
  });
  if (!fullUser) return NextResponse.json({ error: "Хэрэглэгч олдсонгүй" }, { status: 404 });

  // Calculate today's date (Mongolia UTC+8)
  const today = new Date(mongoliaDateKey() + "T00:00:00Z");

  // Check if already checked in today
  const existing = await prisma.dailyCheckIn.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
  });
  if (existing) {
    return NextResponse.json({
      error: "Өнөөдрийн бэлгээ аль хэдийн авсан",
      reward: existing.reward,
      alreadyClaimed: true,
    }, { status: 409 });
  }

  // Update streak
  const { newStreak, lastStreakDate } = updateStreak(fullUser.streak, fullUser.lastStreakDate);

  // Calculate rewards (coin + xp)
  const reward = dailyCheckInReward(newStreak);
  const xpReward = dailyCheckInXpReward(newStreak);

  // Save check-in and update user in transaction.
  // The unique constraint @@unique([userId, date]) on DailyCheckIn protects
  // against concurrent double check-ins — catch that case explicitly.
  let newXp: number;
  let newLevel: number;
  try {
    const after = await prisma.$transaction(async (tx) => {
      await tx.dailyCheckIn.create({
        data: { userId: user.id, date: today, reward, xpReward },
      });
      return addReward(
        tx,
        user.id,
        { xp: xpReward, coins: reward },
        { streak: newStreak, lastStreakDate },
      );
    });
    newXp = after.xp;
    newLevel = after.level;
    keepAlive(checkAchievements(user.id, { newLevel, newStreak }));
  } catch (e) {
    if (isUniqueViolation(e)) {
      return NextResponse.json({
        error: "Өнөөдрийн бэлгээ аль хэдийн авсан",
        alreadyClaimed: true,
      }, { status: 409 });
    }
    throw e;
  }

  return NextResponse.json({
    reward,
    xpReward,
    newXp,
    newLevel,
    streak: newStreak,
    nextMilestone: [7, 14, 21, 28].find((m) => m > newStreak) || null,
  }, { status: 201 });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  // Check today's status
  const today = new Date(mongoliaDateKey() + "T00:00:00Z");

  const todayCheckIn = await prisma.dailyCheckIn.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
  });

  // Get full user streak data
  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { streak: true, lastStreakDate: true },
  });

  const currentStreak = fullUser?.streak || 0;
  const previewStreak = todayCheckIn
    ? currentStreak
    : updateStreak(currentStreak, fullUser?.lastStreakDate || null).newStreak;
  const shownStreak = fullUser ? liveStreak(fullUser) : 0;
  const pendingReward = todayCheckIn ? 0 : dailyCheckInReward(previewStreak);
  const pendingXpReward = todayCheckIn ? 0 : dailyCheckInXpReward(previewStreak);

  return NextResponse.json({
    checkedInToday: !!todayCheckIn,
    todayReward: todayCheckIn?.reward || 0,
    todayXpReward: todayCheckIn?.xpReward || 0,
    pendingReward,
    pendingXpReward,
    streak: shownStreak,
    nextMilestone: [7, 14, 21, 28].find((m) => m > shownStreak) || null,
  });
}
