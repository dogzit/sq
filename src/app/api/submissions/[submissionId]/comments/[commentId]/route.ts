import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { teaches } from "@/lib/classroom";
import { prisma } from "@/lib/db";

/** Take back my own comment. Whoever sent the photo can remove any comment under it, and so can a teacher in their class. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ submissionId: string; commentId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId, commentId } = await params;
  const photo = await prisma.questSubmission.findUnique({ where: { id: submissionId }, select: { quest: { select: { lobbyId: true } } } });
  const any = await teaches(user.id, photo?.quest.lobbyId ?? null);
  const { count } = await prisma.submissionComment.deleteMany({
    where: { id: commentId, submissionId, ...(!any && { OR: [{ userId: user.id }, { submission: { userId: user.id } }] }) },
  });
  if (count === 0) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
