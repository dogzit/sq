import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** Wear a title that was bought, in every team. `purchaseId: null` takes it off. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { purchaseId } = await request.json().catch(() => ({}));

  let equippedTitle: string | null = null;
  if (purchaseId !== null) {
    const purchase = typeof purchaseId === "string"
      ? await prisma.userShopItem.findUnique({ where: { id: purchaseId }, include: { item: true } })
      : null;
    if (!purchase || purchase.userId !== user.id) {
      return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
    }
    if (purchase.item.itemType !== "TITLE") {
      return NextResponse.json({ error: "Энэ бол цол биш" }, { status: 400 });
    }
    equippedTitle = purchase.item.value;
  }

  await prisma.user.update({ where: { id: user.id }, data: { equippedTitle } });
  return NextResponse.json({ equippedTitle });
}
