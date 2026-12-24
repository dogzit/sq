import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { removeMember } from "@/lib/lobbies";
import { createNotification } from "@/lib/notifications";
import { lobbyChannel, pushTo } from "@/lib/pusher-server";

// DELETE — leave the lobby (own id) or kick another member (owner/admin)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ lobbyId: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId, userId } = await params;
  const result = await removeMember(lobbyId, user.id, userId);

  if (result.status === "not-found") {
    return NextResponse.json({ error: "Гишүүн олдсонгүй" }, { status: 404 });
  }
  if (result.status === "forbidden") {
    return NextResponse.json({ error: "Энэ гишүүнийг хасах эрх алга" }, { status: 403 });
  }

  // Take the marker off the map of everyone who stays
  pushTo(lobbyChannel(lobbyId), "location:offline", { userId });

  const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId }, select: { name: true } });
  const name = lobby?.name ?? "Баг";
  if (userId !== user.id) {
    createNotification({
      userId,
      type: "lobby_kicked",
      title: "Багаас хасагдлаа",
      body: `${user.displayName} чамайг "${name}" багаас хаслаа`,
    }).catch(() => {});
  }
  if (result.newOwnerId) {
    createNotification({
      userId: result.newOwnerId,
      type: "lobby_owner",
      title: "👑 Чи багийн ахлагч боллоо",
      body: `${user.displayName} гарсан тул "${name}" багийг одоо чи ахална`,
      metadata: { lobbyId },
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true, closed: result.closed });
}
