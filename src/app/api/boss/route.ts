import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLobbyMember } from "@/lib/access";
import { BOSS_REWARD, claimBoss, getBoss } from "@/lib/boss";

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
  return NextResponse.json({ battle: await getBoss(lobbyId, user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await request.json().catch(() => ({}));
  if (typeof lobbyId !== "string" || !(await isLobbyMember(user.id, lobbyId))) {
    return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  }
  const battle = await getBoss(lobbyId, user.id);
  if (!battle?.defeated) return NextResponse.json({ error: "Boss амьд байна" }, { status: 400 });
  if (battle.myDamage === 0) {
    return NextResponse.json({ error: "Энэ долоо хоногт quest хийсэн хүн л шагнал авна" }, { status: 400 });
  }
  if (!(await claimBoss(lobbyId, user.id, battle.week))) {
    return NextResponse.json({ error: "Шагналаа аль хэдийн авсан" }, { status: 409 });
  }
  return NextResponse.json({ reward: BOSS_REWARD });
}
