import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { expireStaleMatches } from "@/lib/games";

// GET /api/games — list my matches (active + recent completed)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  await expireStaleMatches(user.id);

  const matches = await prisma.gameMatch.findMany({
    where: {
      OR: [{ hostId: user.id }, { guestId: user.id }],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    // `state` stays out: it holds the opponent's hidden move
    select: {
      id: true,
      gameType: true,
      status: true,
      hostId: true,
      guestId: true,
      betAmount: true,
      winnerId: true,
      isDraw: true,
      createdAt: true,
      startedAt: true,
      endedAt: true,
      host: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      guest: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    },
  });

  return NextResponse.json({ matches });
}
