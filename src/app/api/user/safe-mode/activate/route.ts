import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { streakAlive } from "@/lib/streak";
import {
  calculateCampingPassCost,
  isValidDays,
  SAFE_MODE_DAILY_XP,
  SAFE_MODE_MAX_DAYS,
  SAFE_MODE_MIN_DAYS,
} from "@/lib/safe-mode";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { days } = (await req.json().catch(() => null)) ?? {};

  if (!isValidDays(days)) {
    return NextResponse.json(
      { error: `Хоног ${SAFE_MODE_MIN_DAYS}-${SAFE_MODE_MAX_DAYS} хооронд байх ёстой` },
      { status: 400 }
    );
  }

  const cost = calculateCampingPassCost(days);

  const updated = await prisma.$transaction(async (tx) => {
    // The row is locked first, so two taps cannot both extend from the same day and be charged twice
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
    const fresh = await tx.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { coins: true, isSafeMode: true, safeModeExpires: true, lastStreakDate: true },
    });
    if (fresh.coins < cost) throw new Error("INSUFFICIENT");

    // Extend from current expiry if still active, else from now
    const now = new Date();
    const baseDate =
      fresh.isSafeMode && fresh.safeModeExpires && fresh.safeModeExpires > now
        ? fresh.safeModeExpires
        : now;
    const newExpiry = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
    await tx.user.update({
      where: { id: user.id },
      data: {
        coins: { decrement: cost },
        isSafeMode: true,
        safeModeExpires: newExpiry,
        // The pass covers today as well. A streak that is already lost stays lost.
        ...(streakAlive(fresh.lastStreakDate) && { lastStreakDate: new Date(`${mongoliaDateKey(now)}T00:00:00Z`) }),
      },
    });

    await tx.notification.create({
      data: {
        userId: user.id,
        type: "SAFE_MODE_ACTIVATED",
        title: "🏕️ Амралтын горим аслаа",
        body: `${days} хоног тайван яв. Дараалсан өдрүүд чинь тасрахгүй, өдөр бүр +${SAFE_MODE_DAILY_XP} XP орно.`,
        metadata: { days, cost, expiresAt: newExpiry.toISOString() },
      },
    });

    return tx.user.findUnique({
      where: { id: user.id },
      select: { coins: true, isSafeMode: true, safeModeExpires: true },
    });
  }).catch((e) => {
    if (e instanceof Error && e.message === "INSUFFICIENT") return null;
    throw e;
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Coin хүрэлцэхгүй байна" },
      { status: 400 }
    );
  }

  return NextResponse.json({
    success: true,
    days,
    cost,
    coins: updated.coins,
    isSafeMode: updated.isSafeMode,
    safeModeExpires: updated.safeModeExpires,
  });
}
