import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isBirthdayOn, mongoliaDateKey } from "@/lib/mongolia-time";

const BIRTHDAY_COINS = 100;

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const full = await prisma.user.findUnique({
    where: { id: user.id },
    select: { birthDate: true },
  });
  if (!full?.birthDate) return NextResponse.json({ error: "Төрсөн өдөр бүртгэгдээгүй" }, { status: 400 });

  // Birth dates are stored at 00:00Z, so their UTC day is the day the user picked
  const today = mongoliaDateKey();
  const isBirthday = isBirthdayOn(full.birthDate, today);
  if (!isBirthday) return NextResponse.json({ error: "Өнөөдөр таны төрсөн өдөр биш" }, { status: 400 });

  const yearKey = `birthday_${today.slice(0, 4)}`;

  const year = Number(today.slice(0, 4));

  const granted = await prisma.$transaction(async (tx) => {
    // Gifts paid before `birthdayRewardYear` existed left only a notification
    const existing = await tx.notification.findFirst({
      where: { userId: user.id, type: yearKey },
    });
    if (existing) return false;

    // One conditional update, so two requests at once cannot both be paid
    const claim = await tx.user.updateMany({
      where: {
        id: user.id,
        OR: [{ birthdayRewardYear: null }, { birthdayRewardYear: { lt: year } }],
      },
      data: { birthdayRewardYear: year, coins: { increment: BIRTHDAY_COINS } },
    });
    if (claim.count === 0) return false;

    await tx.notification.create({
      data: {
        userId: user.id,
        type: yearKey,
        title: "🎂 Төрсөн өдрийн бэлэг",
        body: `Төрсөн өдрийн баяр хүргэе! +${BIRTHDAY_COINS} Coin бэлэглэлээ.`,
      },
    });
    return true;
  });

  if (!granted) return NextResponse.json({ alreadyGranted: true });
  return NextResponse.json({ granted: true, coins: BIRTHDAY_COINS });
}
