import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccessQuest } from "@/lib/access";
import { teaches } from "@/lib/classroom";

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
      lobby: { select: { kind: true } },
      _count: { select: { submissions: true } },
    },
  });

  if (!quest || !(await canAccessQuest(user, quest))) {
    return NextResponse.json({ error: "Quest олдсонгүй" }, { status: 404 });
  }

  const isOpen = quest.status === "ACTIVE" && quest.expiresAt > new Date();
  const { lobby, ...shown } = quest;
  const inClass = lobby?.kind === "CLASSROOM";
  return NextResponse.json({ quest: { ...shown, isOpen, inClass, iTeach: inClass && (await teaches(user.id, quest.lobbyId)) } });
}
