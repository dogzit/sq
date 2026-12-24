import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isTown } from "@/lib/towns";

/** Choose where the weather and the quests are for. The phone is never asked for its position. */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const { town } = (await request.json().catch(() => null)) ?? {};
  if (!isTown(town)) return NextResponse.json({ error: "Жагсаалтаас сонгоно уу" }, { status: 400 });
  await prisma.user.update({ where: { id: user.id }, data: { town } });
  return NextResponse.json({ town });
}
