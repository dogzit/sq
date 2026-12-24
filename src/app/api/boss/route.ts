import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLobbyMember } from "@/lib/access";
import { checkAchievements } from "@/lib/achievements";
import { BOSS_REWARD, claimBoss, getBoss, unclaimedBoss } from "@/lib/boss";
import { keepAlive } from "@/lib/keep-alive";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { resolveExpiredSubmissions } from "@/lib/submissions";

/** Without a lobbyId: the lobby with the freshest quest activity of this user. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  let lobbyId = new URL(request.url).searchParams.get("lobbyId");
  if (lobbyId) {
    if (!(await isLobbyMember(user.id, lobbyId))) {
      return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
    }
  } else {
    const memberships = await prisma.lobbyMember.findMany({
      where: { userId: user.id, lobby: { isActive: true } },
      select: { lobbyId: true, joinedAt: true },
      orderBy: { joinedAt: "desc" },
    });
    if (memberships.length > 1) {
      const last = await prisma.questSubmission.findFirst({
        where: { quest: { lobbyId: { in: memberships.map((m) => m.lobbyId) } } },
        orderBy: { createdAt: "desc" },
        select: { quest: { select: { lobbyId: true } } },
      });
      lobbyId = last?.quest.lobbyId ?? null;
    }
    lobbyId ??= memberships[0]?.lobbyId ?? null;
  }
  if (!lobbyId) return NextResponse.json({ battle: null });
  // A vote that ran out may still have to hit the boss
  await resolveExpiredSubmissions({ lobbyIds: [lobbyId] });
  const [battle, unclaimed] = await Promise.all([getBoss(lobbyId, user.id), unclaimedBoss(lobbyId, user.id)]);
  return NextResponse.json({ battle: battle && { ...battle, unclaimed } });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId, week } = await request.json().catch(() => ({}));
  if (typeof lobbyId !== "string" || !(await isLobbyMember(user.id, lobbyId))) {
    return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  }
  // The boss of last week can still be claimed: a team often wins on Sunday night
  const lastWeek = new Date(weekBounds(mongoliaWeekKey()).start.getTime() - 1);
  const battle = await getBoss(lobbyId, user.id, week === mongoliaWeekKey(lastWeek) ? lastWeek : undefined);
  if (!battle?.defeated) return NextResponse.json({ error: "Босс амьд байна" }, { status: 400 });
  if (battle.myDamage === 0) {
    return NextResponse.json({ error: "Тэр долоо хоногт quest хийсэн хүн л шагнал авна" }, { status: 400 });
  }
  if (!(await claimBoss(lobbyId, user.id, battle.week))) {
    return NextResponse.json({ error: "Шагналаа аль хэдийн авсан" }, { status: 409 });
  }
  keepAlive(checkAchievements(user.id, { bossClaimed: true }));
  return NextResponse.json({ reward: BOSS_REWARD });
}
