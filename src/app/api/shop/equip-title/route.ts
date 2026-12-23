import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { purchaseId, lobbyId } = await request.json().catch(() => ({}));

  if (typeof lobbyId !== "string" || !lobbyId) {
    return NextResponse.json({ error: "Худалдан авалт болон lobby шаардлагатай" }, { status: 400 });
  }

  const setTitle = (customTitle: string | null) =>
    prisma.lobbyMember.updateMany({
      where: { userId: user.id, lobbyId },
      data: { customTitle },
    });

  // Unequip: clear the field.
  if (purchaseId === null) {
    await setTitle(null);
    return NextResponse.json({ title: null });
  }
  if (typeof purchaseId !== "string" || !purchaseId) {
    return NextResponse.json({ error: "Худалдан авалт болон lobby шаардлагатай" }, { status: 400 });
  }

  const purchase = await prisma.userShopItem.findUnique({
    where: { id: purchaseId },
    include: { item: true },
  });

  if (!purchase || purchase.userId !== user.id) {
    return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  }
  if (purchase.item.itemType !== "TITLE") {
    return NextResponse.json({ error: "Title төрлийн бараа биш байна" }, { status: 400 });
  }

  // Update lobby member's custom title
  const { count } = await setTitle(purchase.item.value);
  if (count === 0) return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });

  return NextResponse.json({ title: purchase.item.value });
}
