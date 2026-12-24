import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLobbyMember } from "@/lib/access";
import { circleOf, mayMeet } from "@/lib/contact";
import { VISIBLE } from "@/lib/legal";
import { liveStreak } from "@/lib/streak";

const PLAYER = {
  id: true, username: true, displayName: true,
  avatarUrl: true, xp: true, coins: true, level: true, streak: true, lastStreakDate: true,
  equippedFrameValue: true, equippedTitle: true,
} as const;

/** Shown to others: the streak of today, without the date behind it. */
const shown = <T extends { streak: number; lastStreakDate: Date | null }>({ lastStreakDate, ...u }: T) => ({
  ...u,
  streak: liveStreak({ streak: u.streak, lastStreakDate }),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const lobbyId = searchParams.get("lobbyId");

  if (lobbyId) {
    if (!user.isAdmin && !(await isLobbyMember(user.id, lobbyId))) {
      return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
    }

    // Lobby leaderboard
    const members = await prisma.lobbyMember.findMany({
      where: { lobbyId },
      include: {
        user: { select: PLAYER },
      },
      orderBy: [{ xpInLobby: "desc" }, { joinedAt: "asc" }],
    });

    return NextResponse.json({
      leaderboard: members.map((m, i) => ({
        rank: i + 1,
        ...shown(m.user),
        xpInLobby: m.xpInLobby,
      })),
    });
  }

  // Global leaderboard
  const [users, circle] = await Promise.all([
    prisma.user.findMany({
      where: VISIBLE,
      select: { ...PLAYER, birthDate: true },
      orderBy: [{ xp: "desc" }, { createdAt: "asc" }],
      take: 50,
    }),
    circleOf(user.id),
  ]);
  const known = new Set([user.id, ...circle]);

  return NextResponse.json({
    // An adult and a minor who do not know each other see the name, not the face
    leaderboard: users.map(({ birthDate, ...u }, i) => ({
      rank: i + 1,
      ...shown(u),
      avatarUrl: user.isAdmin || known.has(u.id) || mayMeet(user.birthDate, birthDate) ? u.avatarUrl : null,
    })),
  });
}
