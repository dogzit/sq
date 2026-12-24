import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { removeMember, setLeader } from "@/lib/lobbies";
import { createNotification } from "@/lib/notifications";
import { lobbyChannel, pushTo } from "@/lib/pusher-server";

const REFUSED = {
  "not-found": { error: "Гишүүн олдсонгүй", status: 404 },
  forbidden: { error: "Зөвхөн ахлагч туслахаа сонгоно", status: 403 },
  minor: { error: "Ангид зөвхөн 18 хүрсэн хүн туслах багш болно", status: 403 },
} as const;

// PATCH — the owner names a member as a second leader, or takes that back
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ lobbyId: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId, userId } = await params;
  const { leads } = (await request.json().catch(() => null)) ?? {};
  if (typeof leads !== "boolean") return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });

  const result = await setLeader(lobbyId, user.id, userId, leads);
  if (result !== "done") return NextResponse.json({ error: REFUSED[result].error }, { status: REFUSED[result].status });

  if (leads) {
    const { name, kind } = await prisma.lobby.findUniqueOrThrow({ where: { id: lobbyId }, select: { name: true, kind: true } });
    const classroom = kind === "CLASSROOM";
    createNotification({
      userId,
      type: "lobby_owner",
      title: classroom ? "👑 Та туслах багш боллоо" : "👑 Чи туслах ахлагч боллоо",
      body: `${user.displayName} ${classroom ? "таныг" : "чамайг"} "${name}" ${classroom ? "ангид" : "багт"} туслахаар сонголоо`,
      metadata: { lobbyId },
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}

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

  const { name, classroom } = result;
  if (userId !== user.id) {
    createNotification({
      userId,
      type: "lobby_kicked",
      title: classroom ? "Ангиас хасагдлаа" : "Багаас хасагдлаа",
      body: `${user.displayName} чамайг "${name}" ${classroom ? "ангиас" : "багаас"} хаслаа`,
    }).catch(() => {});
  }
  if (result.newOwnerId) {
    createNotification({
      userId: result.newOwnerId,
      type: "lobby_owner",
      title: classroom ? "👑 Та ангийн багш боллоо" : "👑 Чи багийн ахлагч боллоо",
      body: `${user.displayName} гарсан тул "${name}" ${classroom ? "ангийг одоо та удирдана" : "багийг одоо чи ахална"}`,
      metadata: { lobbyId },
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true, closed: result.closed });
}
