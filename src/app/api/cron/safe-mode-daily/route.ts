import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { isCronRequest } from "@/lib/cron-auth";
import { addReward } from "@/lib/economy";
import { PLACE_MS } from "@/lib/map-rules";
import { mongoliaDateKey, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { pairHousekeeping } from "@/lib/pair";
import { announcePaymentsStart, settleRecent } from "@/lib/plus";
import { SAFE_MODE_DAILY_XP } from "@/lib/safe-mode";
import { secretHousekeeping } from "@/lib/secret";
import { streakAlive } from "@/lib/streak";
import { sweepMedia } from "@/lib/user-media";

export const maxDuration = 300;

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

/** Daily cleaning. A failure here must not stop the XP below. */
async function housekeeping(now: Date) {
  const jobs = await Promise.allSettled([
    prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }),
    // Sign-ups nobody finished: an email, a birth date and maybe a parent's address we have no use for
    prisma.pendingSignup.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } } }),
    // A phone that died never said goodbye: forget the place it sent last
    prisma.userLocation.updateMany({
      where: { sharing: true, OR: [{ placeAt: null }, { placeAt: { lt: new Date(now.getTime() - PLACE_MS) } }] },
      data: { sharing: false, latitude: 0, longitude: 0, accuracy: null, placeAt: null },
    }),
    announcePaymentsStart(now),
    settleRecent(),
    pairHousekeeping(now),
    secretHousekeeping(now),
    sweepMedia(now),
  ]);
  for (const j of jobs) if (j.status === "rejected") console.error("Housekeeping failed:", j.reason);
}

async function processSafeMode() {
  const now = new Date();
  await housekeeping(now);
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
    select: { id: true, streak: true, lastStreakDate: true },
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
      // Аль хэдийн тасарсан streak-ийг амилуулахгүй
      const kept = u.streak > 0 && streakAlive(u.lastStreakDate, now);
      await addReward(tx, u.id, { xp: SAFE_MODE_DAILY_XP }, kept ? { lastStreakDate: todayMidnight } : {});
      await tx.notification.create({
        data: {
          userId: u.id,
          type: "SAFE_MODE_DAILY_XP",
          title: "🏕️ Аян сайхан байна уу?",
          body: `+${SAFE_MODE_DAILY_XP} XP орлоо.${kept ? ` ${u.streak} хоног чинь хэвээр.` : ""}`,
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
