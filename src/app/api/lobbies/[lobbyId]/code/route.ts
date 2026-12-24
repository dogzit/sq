import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { freshCode } from "@/lib/lobbies";
import { rateLimit } from "@/lib/rate-limit";

/** A new team code. The old one, and every link and poster made with it, stops working at once. */
export async function POST(_request: Request, { params }: { params: Promise<{ lobbyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await params;
  const leads = await prisma.lobbyMember.count({ where: { userId: user.id, lobbyId, role: { in: ["OWNER", "ADMIN"] } } });
  if (!leads) return NextResponse.json({ error: "Зөвхөн ахлагч кодыг солино" }, { status: 403 });
  if (!(await rateLimit(`code:${lobbyId}`, { maxRequests: 10, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өнөөдөр олон удаа сольсон байна" }, { status: 429 });
  }

  const { code } = await prisma.lobby.update({ where: { id: lobbyId }, data: { code: await freshCode() }, select: { code: true } });
  return NextResponse.json({ code });
}
