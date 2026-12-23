import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isBossLook, isQuestTheme } from "@/lib/plans";
import { isActive } from "@/lib/plus";

/** Party Pass choices: the theme of the daily quests and the name of the boss. */
export async function PUT(request: Request, { params }: { params: Promise<{ lobbyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await params;
  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
    select: { role: true, lobby: { select: { passUntil: true } } },
  });
  if (!member || member.role === "MEMBER") return NextResponse.json({ error: "Зөвхөн багийн ахлагч сонгоно" }, { status: 403 });
  if (!isActive(member.lobby.passUntil)) return NextResponse.json({ error: "Багийн пасс хэрэгтэй" }, { status: 402 });

  const body = (await request.json().catch(() => null)) ?? {};
  const data: { questTheme?: string | null; bossLook?: string | null } = {};
  if ("questTheme" in body) {
    if (body.questTheme !== null && !isQuestTheme(body.questTheme)) return NextResponse.json({ error: "Ийм сэдэв алга" }, { status: 400 });
    data.questTheme = body.questTheme;
  }
  if ("bossLook" in body) {
    if (body.bossLook !== null && !isBossLook(body.bossLook)) return NextResponse.json({ error: "Ийм босс алга" }, { status: 400 });
    data.bossLook = body.bossLook;
  }
  const lobby = await prisma.lobby.update({ where: { id: lobbyId }, data, select: { questTheme: true, bossLook: true } });
  return NextResponse.json({ lobby });
}
