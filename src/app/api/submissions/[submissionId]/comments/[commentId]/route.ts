import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** Take back my own comment. Whoever sent the photo can remove any comment under it. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ submissionId: string; commentId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId, commentId } = await params;
  const { count } = await prisma.submissionComment.deleteMany({
    where: { id: commentId, submissionId, OR: [{ userId: user.id }, { submission: { userId: user.id } }] },
  });
  if (count === 0) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
