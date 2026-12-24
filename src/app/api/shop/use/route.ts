import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isBlocked } from "@/lib/blocks";
import { areConnected } from "@/lib/access";
import { createNotification } from "@/lib/notifications";
import { shopUseSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const parsed = shopUseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Худалдан авалт болон хэрэглэгч шаардлагатай" }, { status: 400 });
  }

  const { purchaseId, targetUserId } = parsed.data;

  const purchase = await prisma.userShopItem.findUnique({
    where: { id: purchaseId },
    include: { item: true },
  });

  if (!purchase || purchase.userId !== user.id) {
    return NextResponse.json({ error: "Бараа олдсонгүй" }, { status: 404 });
  }
  if (purchase.used) {
    return NextResponse.json({ error: "Аль хэдийн ашигласан байна" }, { status: 400 });
  }
  if (purchase.item.itemType === "TITLE" || purchase.item.itemType === "AVATAR_FRAME") {
    return NextResponse.json({ error: "Энэ төрлийн бараа хэрэглэгч дээр ашиглах боломжгүй" }, { status: 400 });
  }
  if (purchase.item.itemType === "QUEST_REROLL") {
    return NextResponse.json({ error: "Quest reroll ашиглана уу" }, { status: 400 });
  }

  // XP_BOOST: self-only. BUFF/DEBUFF: others only.
  if (purchase.item.itemType === "XP_BOOST") {
    if (targetUserId !== user.id) {
      return NextResponse.json({ error: "XP Boost-ыг зөвхөн өөртөө ашиглана" }, { status: 400 });
    }
  } else if (targetUserId === user.id) {
    return NextResponse.json({ error: "Өөртөө ашиглах боломжгүй" }, { status: 400 });
  }

  // Lobby mates can block each other and still share the lobby
  if (targetUserId !== user.id && (!(await areConnected(user.id, targetUserId)) || (await isBlocked(user.id, targetUserId)))) {
    return NextResponse.json({ error: "Зөвхөн найз эсвэл lobby-н гишүүн дээр ашиглана" }, { status: 403 });
  }

  const effectType = (purchase.item.itemType === "DEBUFF") ? "DEBUFF" : "BUFF";
  const multiplier = parseFloat(purchase.item.value);
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    return NextResponse.json({ error: "Барааны тохиргоо буруу байна" }, { status: 400 });
  }

  const effect = await prisma.$transaction(async (tx) => {
    // Mark purchase as used first. A second tap matches nothing and creates nothing.
    const claim = await tx.userShopItem.updateMany({
      where: { id: purchaseId, userId: user.id, used: false },
      data: { used: true },
    });
    if (claim.count === 0) return null;

    // Create effect lasting 24 hours
    return tx.activeEffect.create({
      data: {
        effectType,
        multiplier,
        casterId: user.id,
        targetId: targetUserId,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  });
  if (!effect) {
    return NextResponse.json({ error: "Аль хэдийн ашигласан байна" }, { status: 409 });
  }

  // Notify target if it's not self
  if (targetUserId !== user.id) {
    createNotification({
      userId: targetUserId,
      type: effectType === "BUFF" ? "buff_received" : "debuff_received",
      title: effectType === "BUFF" ? "Buff авлаа!" : "Debuff ирлээ!",
      body: `${user.displayName} танд ${purchase.item.name} ашиглалаа`,
      metadata: { effectId: effect.id, casterName: user.displayName },
    }).catch(() => {});
  }

  return NextResponse.json({ effect }, { status: 201 });
}
