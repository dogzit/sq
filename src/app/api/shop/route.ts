import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { checkAchievements } from "@/lib/achievements";
import { eventOfItem, shownEvent } from "@/lib/events";
import { INVITE_FRAME } from "@/lib/invite-rules";
import { keepAlive } from "@/lib/keep-alive";
import { createNotification } from "@/lib/notifications";
import { activePair, otherOf } from "@/lib/pair";
import { isPairFrame } from "@/lib/pair-content";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const items = await prisma.shopItem.findMany({
    orderBy: [{ itemType: "asc" }, { price: "asc" }],
  });

  const [purchased, effects] = await Promise.all([
    // Get user's purchased items
    prisma.userShopItem.findMany({
      where: { userId: user.id },
      include: { item: true },
    }),
    // What works on this player right now, the strongest first
    prisma.activeEffect.findMany({
      where: { targetId: user.id, expiresAt: { gt: new Date() } },
      select: { id: true, multiplier: true, expiresAt: true, casterId: true, caster: { select: { displayName: true } } },
      orderBy: { multiplier: "desc" },
    }),
  ]);

  // The reward of an event is on the shelf only while people can still win it. A friend can be brought every day.
  const event = shownEvent();
  const onShelf = (item: (typeof items)[number]) => item.price > 0 || item.value === INVITE_FRAME || (event && eventOfItem(item.value)?.id === event.id) || purchased.some((p) => p.shopItemId === item.id);

  return NextResponse.json({
    items: items.filter(onShelf),
    purchased,
    effects: effects.map(({ casterId, caster, ...e }) => ({ ...e, from: casterId === user.id ? null : caster.displayName })),
    userCoins: user.coins,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { shopItemId } = await request.json().catch(() => ({}));
  if (typeof shopItemId !== "string") {
    return NextResponse.json({ error: "Бараа олдсонгүй" }, { status: 404 });
  }

  const item = await prisma.shopItem.findUnique({ where: { id: shopItemId } });
  if (!item) return NextResponse.json({ error: "Бараа олдсонгүй" }, { status: 404 });
  if (item.price <= 0) return NextResponse.json({ error: "Үүнийг зарахгүй. Event, тэмцээн, урилгаар л авна" }, { status: 409 });

  // A frame for two is one frame in two halves: whoever pays, both get it
  const pair = isPairFrame(item.value) ? await activePair(user.id) : null;
  if (isPairFrame(item.value) && !pair) return NextResponse.json({ error: "Энэ хүрээ хос хүмүүст зориулагдсан" }, { status: 409 });
  const partnerId = pair && otherOf(pair, user.id);

  // Atomic purchase: conditional deduct (prevents stale-read double-spend),
  // duplicate cosmetic block, then create the purchase row.
  try {
    const purchase = await prisma.$transaction(async (tx) => {
      // One purchase at a time per user, or two taps could both pass the ownership check. A frame for two locks both.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" IN (${user.id}, ${partnerId ?? user.id}) ORDER BY "id" FOR UPDATE`;
      // Cosmetics (TITLE, AVATAR_FRAME) are owned forever — block duplicate purchases.
      if (item.itemType === "TITLE" || item.itemType === "AVATAR_FRAME") {
        const existing = await tx.userShopItem.findFirst({
          where: { userId: user.id, shopItemId: item.id },
        });
        if (existing) throw new Error("ALREADY_OWNED");
      }
      // Atomic conditional decrement — only succeeds if coins are still ≥ price.
      const charge = await tx.user.updateMany({
        where: { id: user.id, coins: { gte: item.price } },
        data: { coins: { decrement: item.price } },
      });
      if (charge.count === 0) throw new Error("INSUFFICIENT_COINS");
      if (partnerId && !(await tx.userShopItem.count({ where: { userId: partnerId, shopItemId: item.id } }))) {
        await tx.userShopItem.create({ data: { userId: partnerId, shopItemId: item.id } });
      }
      return tx.userShopItem.create({
        data: { userId: user.id, shopItemId: item.id },
        include: { item: true },
      });
    });
    if (partnerId) {
      createNotification({ userId: partnerId, type: "pair_gift", title: `${item.iconEmoji} Чамд бэлэг ирлээ`, body: `${user.displayName} та хоёрт «${item.name}» хүрээ авчээ. Дэлгүүрийн цүнхнээсээ зүүгээрэй`, fromUserId: user.id }).catch(() => {});
    }
    keepAlive(checkAchievements(user.id, { coinsSpent: item.price }));
    return NextResponse.json({ purchase }, { status: 201 });
  } catch (e: any) {
    if (e.message === "INSUFFICIENT_COINS") {
      return NextResponse.json({ error: "Coin хүрэхгүй байна" }, { status: 400 });
    }
    if (e.message === "ALREADY_OWNED") {
      return NextResponse.json({ error: "Аль хэдийн авсан байна" }, { status: 409 });
    }
    throw e;
  }
}
