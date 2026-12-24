import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { blockUser } from "@/lib/blocks";
import { prisma } from "@/lib/db";

/** People I have blocked. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const rows = await prisma.block.findMany({
    where: { blockerId: user.id },
    orderBy: { createdAt: "desc" },
    select: { blocked: { select: { id: true, username: true, displayName: true, avatarUrl: true, level: true } } },
  });
  return NextResponse.json({ users: rows.map((r) => r.blocked) });
}

async function targetOf(request: Request, me: string) {
  const { userId } = (await request.json().catch(() => null)) ?? {};
  if (typeof userId !== "string" || !userId || userId === me) return null;
  return prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const target = await targetOf(request, user.id);
  if (!target) return NextResponse.json({ error: "Хэрэглэгч олдсонгүй" }, { status: 404 });
  await blockUser(user.id, target.id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const target = await targetOf(request, user.id);
  if (!target) return NextResponse.json({ error: "Хэрэглэгч олдсонгүй" }, { status: 404 });
  await prisma.block.deleteMany({ where: { blockerId: user.id, blockedId: target.id } });
  return NextResponse.json({ ok: true });
}
