import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { isCronRequest } from "@/lib/cron-auth";
import { addReward } from "@/lib/economy";
import { mongoliaDateKey, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { SAFE_MODE_DAILY_XP } from "@/lib/safe-mode";

// Vercel Cron-аас өдөр бүр (UTC+8 08:00) дуудна
// Эсвэл админ ажиллуулна

export async function GET(request: Request) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return processSafeMode();
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }
  return processSafeMode();
}

async function processSafeMode() {
  const now = new Date();
  // Same form as economy.updateStreak stores: the Mongolian day at 00:00Z
  const todayMidnight = new Date(`${mongoliaDateKey(now)}T00:00:00Z`);

  // ── 1. Expire-сэн SafeMode хэрэглэгчдийг унтрааx ──
  const expiredResult = await prisma.user.updateMany({
    where: {
      isSafeMode: true,
      safeModeExpires: { lte: now },
    },
    data: {
      isSafeMode: false,
    },
  });

  // ── 2. Идэвхтэй SafeMode хэрэглэгчдийг олох ──
  const activeUsers = await prisma.user.findMany({
    where: {
      isSafeMode: true,
      safeModeExpires: { gt: now },
    },
    select: { id: true },
  });

  if (activeUsers.length === 0) {
    return NextResponse.json({
      success: true,
      expired: expiredResult.count,
      processed: 0,
      message: "Идэвхтэй SafeMode хэрэглэгч алга",
    });
  }

  // ── 3. Хэрэглэгч тус бүрд +10 XP, streak царцаах ──
  const ops = activeUsers.map((u) =>
    prisma.$transaction(async (tx) => {
      // Claim today first, so running the job twice pays once
      const claimed = await tx.notification.count({
        where: { userId: u.id, type: "SAFE_MODE_DAILY_XP", createdAt: { gte: mongoliaStartOfDay(now) } },
      });
      if (claimed > 0) return false;

      // Streak-ийг өнөөдрийн огноогоор update хийж царцаана —
      // дараа өдөр streak логик "ѳчигдөр" гэж үзнэ
      await addReward(tx, u.id, { xp: SAFE_MODE_DAILY_XP }, { lastStreakDate: todayMidnight });
      await tx.notification.create({
        data: {
          userId: u.id,
          type: "SAFE_MODE_DAILY_XP",
          title: "🏕️ Camping XP",
          body: `Safe Mode-д +${SAFE_MODE_DAILY_XP} XP олголоо. Streak тань хадгалагдсан.`,
          metadata: { xpAwarded: SAFE_MODE_DAILY_XP },
        },
      });
      return true;
    }, { isolationLevel: "Serializable" })
  );

  // Зэрэгцээ ажиллуулна
  const settled = await Promise.allSettled(ops);
  for (const r of settled) if (r.status === "rejected") console.error("Safe mode XP failed:", r.reason);
  const paid = settled.filter((r) => r.status === "fulfilled" && r.value).length;

  return NextResponse.json({
    success: true,
    expired: expiredResult.count,
    processed: paid,
    xpPerUser: SAFE_MODE_DAILY_XP,
    totalXpAwarded: paid * SAFE_MODE_DAILY_XP,
    processedAt: now.toISOString(),
  });
}
