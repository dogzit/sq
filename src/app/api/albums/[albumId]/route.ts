import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// DELETE — remove the album. The submissions and photos themselves stay.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ albumId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { albumId } = await params;
  const { count } = await prisma.album.deleteMany({ where: { id: albumId, userId: user.id } });
  if (count === 0) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
