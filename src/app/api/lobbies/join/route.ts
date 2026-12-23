import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { joinLobby } from "@/lib/lobbies";
import { lobbyJoinSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = lobbyJoinSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { code } = parsed.data;

  const lobby = await prisma.lobby.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true },
  });
  const result = lobby ? await joinLobby(user.id, lobby.id) : "not-found";

  if (!lobby || result === "not-found") {
    return NextResponse.json({ error: "Lobby олдсонгүй" }, { status: 404 });
  }
  if (result === "full") {
    return NextResponse.json({ error: "Lobby дүүрсэн байна" }, { status: 400 });
  }
  if (result === "already-member") {
    return NextResponse.json({ error: "Аль хэдийн гишүүн байна" }, { status: 409 });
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
