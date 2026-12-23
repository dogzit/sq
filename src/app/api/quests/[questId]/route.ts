import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccessQuest } from "@/lib/access";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ questId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { questId } = await params;

  const quest = await prisma.quest.findUnique({
    where: { id: questId },
    include: {
      submissions: {
        where: { userId: user.id },
        select: { id: true, vetoStatus: true, mediaUrl: true, mediaType: true },
      },
      _count: { select: { submissions: true } },
    },
  });

  if (!quest || !(await canAccessQuest(user, quest))) {
    return NextResponse.json({ error: "Quest олдсонгүй" }, { status: 404 });
  }

  const isOpen = quest.status === "ACTIVE" && quest.expiresAt > new Date();
  return NextResponse.json({ quest: { ...quest, isOpen } });
}
