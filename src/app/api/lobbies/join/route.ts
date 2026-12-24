import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { JOIN_ERRORS, joinLobby, lobbyByCode } from "@/lib/lobbies";
import { rateLimit } from "@/lib/rate-limit";
import { lobbyJoinSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.need === "suspended") return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = lobbyJoinSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { code } = parsed.data;

  if (!(await rateLimit(`join:${user.id}`, { maxRequests: 20, windowMs: 10 * 60_000 })).success) {
    return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });
  }
  const lobby = await lobbyByCode(code);
  if (lobby && user.need) {
    // The terms or a parent's answer are still missing. The team waits, and joinWaiting() finishes this.
    await prisma.user.update({ where: { id: user.id }, data: { joinCode: code.toUpperCase() } });
    return NextResponse.json({ waiting: true }, { status: 202 });
  }
  const result = lobby ? await joinLobby(user.id, lobby.id) : "not-found";
  if (!lobby || (result !== "joined" && result !== "already-member")) {
    const { error, status } = JOIN_ERRORS[result as keyof typeof JOIN_ERRORS];
    return NextResponse.json({ error }, { status });
  }
  if (result === "already-member") {
    return NextResponse.json({ error: "Чи энэ багт аль хэдийн байгаа", lobbyId: lobby.id }, { status: 409 });
  }

  const updated = await prisma.lobby.findUnique({
    where: { id: lobby.id },
    include: {
      owner: { select: { id: true, username: true, displayName: true } },
      members: {
        include: {
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true, xp: true, equippedFrameValue: true } },
        },
      },
    },
  });

  return NextResponse.json({ lobby: updated });
}
