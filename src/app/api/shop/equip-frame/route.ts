import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { activePair, sideOf } from "@/lib/pair";
import { isPairFrame, pairFrameHalf } from "@/lib/pair-content";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const purchaseId: string | null = body?.purchaseId ?? null;

  // Unequip: clear the field.
  if (!purchaseId) {
    await prisma.user.update({
      where: { id: user.id },
      data: { equippedFrameValue: null },
    });
    return NextResponse.json({ equippedFrameValue: null });
  }

  const purchase = await prisma.userShopItem.findUnique({
    where: { id: purchaseId },
    include: { item: true },
  });

  if (!purchase || purchase.userId !== user.id) {
    return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  }
  if (purchase.item.itemType !== "AVATAR_FRAME") {
    return NextResponse.json({ error: "Энэ бол хүрээ биш" }, { status: 400 });
  }

  let equippedFrameValue = purchase.item.value;
  if (isPairFrame(equippedFrameValue)) {
    const pair = await activePair(user.id);
    if (!pair) return NextResponse.json({ error: "Энэ хүрээ хос хүмүүст зориулагдсан" }, { status: 409 });
    equippedFrameValue = pairFrameHalf(equippedFrameValue, sideOf(pair, user.id));
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { equippedFrameValue },
  });

  return NextResponse.json({ equippedFrameValue });
}
