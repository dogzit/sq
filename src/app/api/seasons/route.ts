import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** My own seasons that have ended, and the quests I did in them. Nobody else can read these. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const [seasons, quests] = await Promise.all([
    prisma.seasonResult.findMany({
      where: { userId: user.id },
      select: { season: true, xp: true, coins: true, level: true, streak: true, quests: true, endedAt: true },
      orderBy: { season: "desc" },
    }),
    prisma.pastQuest.findMany({
      where: { userId: user.id, status: "APPROVED" },
      select: { id: true, season: true, title: true, pillar: true, teamName: true, caption: true, mediaType: true, mediaUrl: true, extraMediaUrls: true, xpAwarded: true, doneAt: true },
      orderBy: { doneAt: "desc" },
    }),
  ]);
  return NextResponse.json({ seasons, quests });
}
