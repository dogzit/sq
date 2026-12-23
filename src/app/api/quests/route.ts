import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLobbyMember } from "@/lib/access";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const lobbyId = searchParams.get("lobbyId");
  const now = new Date();

  if (lobbyId && !user.isAdmin && !(await isLobbyMember(user.id, lobbyId))) {
    return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  }

  const quests = await prisma.quest.findMany({
    where: {
      AND: [
        lobbyId
          ? { lobbyId }
          : {
              OR: [
                { lobby: { members: { some: { userId: user.id } } } },
                { lobbyId: null, forUserId: null },
                { forUserId: user.id },
              ],
            },
        {
          OR: [
            { status: "ACTIVE", expiresAt: { gt: now } },
            // Closed quests stay listed while a submission still waits for votes.
            { submissions: { some: { vetoStatus: "PENDING", vetoDeadline: { gt: now } } } },
          ],
        },
      ],
    },
    include: {
      lobby: {
        select: {
          id: true,
          name: true,
          _count: { select: { members: true } },
        },
      },
      submissions: {
        where: { userId: user.id },
        select: {
          id: true,
          vetoStatus: true,
          mediaUrl: true,
          mediaType: true,
          approveCount: true,
          rejectCount: true,
        },
      },
      _count: {
        select: {
          submissions: {
            where: {
              userId: { not: user.id },
              vetoStatus: "PENDING",
              votes: { none: { voterId: user.id } },
            },
          },
        },
      },
    },
    orderBy: { expiresAt: "asc" },
  });

  return NextResponse.json({ quests });
}
