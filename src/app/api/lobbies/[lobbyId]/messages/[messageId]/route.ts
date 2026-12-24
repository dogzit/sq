import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { lobbyChannel, pushTo } from "@/lib/pusher-server";

/** Take back my own message. Leaders of the team can remove any message in it. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ lobbyId: string; messageId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId, messageId } = await params;
  const member = await prisma.lobbyMember.findUnique({ where: { userId_lobbyId: { userId: user.id, lobbyId } }, select: { role: true } });
  if (!member) return NextResponse.json({ error: "Эрх алга" }, { status: 403 });

  const { count } = await prisma.lobbyMessage.deleteMany({
    where: { id: messageId, lobbyId, ...(member.role === "MEMBER" && { userId: user.id }) },
  });
  if (count === 0) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });

  pushTo(lobbyChannel(lobbyId), "chat:gone", { id: messageId });
  return NextResponse.json({ ok: true });
}
