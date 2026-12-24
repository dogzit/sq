import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { checkAchievements } from "@/lib/achievements";
import { keepAlive } from "@/lib/keep-alive";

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

  return NextResponse.json({
    items,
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

  // Atomic purchase: conditional deduct (prevents stale-read double-spend),
  // duplicate cosmetic block, then create the purchase row.
  try {
    const purchase = await prisma.$transaction(async (tx) => {
      // One purchase at a time per user, or two taps could both pass the ownership check.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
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
      return tx.userShopItem.create({
        data: { userId: user.id, shopItemId: item.id },
        include: { item: true },
      });
    });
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
