import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { blockedEitherWay } from "@/lib/blocks";
import { NO_MAP } from "@/lib/classroom-rules";
import { PLACE_MS } from "@/lib/map-rules";
import { locationSchema } from "@/lib/validations";
import { pushTo, lobbyChannel } from "@/lib/pusher-server";
import { pushToUsers } from "@/lib/realtime";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = locationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { latitude, longitude, accuracy } = parsed.data;
  const heading = parsed.data.heading ?? null;
  const speed = parsed.data.speed ?? null;
  const battery = parsed.data.battery ?? null;

  const now = new Date();
  const location = await prisma.userLocation.upsert({
    where: { userId: user.id },
    update: { latitude, longitude, accuracy, sharing: true, placeAt: now },
    create: { userId: user.id, latitude, longitude, accuracy, sharing: true, placeAt: now },
  });

  // ── REALTIME: same fog-of-war rule as GET ──
  // Only players who cleared the fog are visible, and only to lobby-mates who cleared it too.
  if (location.visibleUntil <= now) return NextResponse.json({ location });

  const viewers = await prisma.lobbyMember.findMany({
    where: {
      userId: { notIn: [user.id, ...(await blockedEitherWay(user.id))] },
      lobby: { kind: "TEAM", members: { some: { userId: user.id } } },
      user: { locations: { visibleUntil: { gt: now } } },
    },
    select: { userId: true },
    distinct: ["userId"],
  });

  const payload = {
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl ?? null,
    equippedFrameValue: user.equippedFrameValue ?? null,
    latitude,
    longitude,
    accuracy: accuracy ?? null,
    heading,
    speed,
    battery,
    updatedAt: now.toISOString(),
  };

  pushToUsers(viewers.map((v) => v.userId), "location:update", payload);

  return NextResponse.json({ location });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  // Stop sharing — flip the flag and broadcast offline to every lobby.
  await prisma.userLocation.updateMany({
    where: { userId: user.id },
    // The row also holds the fog timer, so it stays, but without the place
    data: { sharing: false, latitude: 0, longitude: 0, accuracy: null, placeAt: null },
  });

  const memberships = await prisma.lobbyMember.findMany({
    where: { userId: user.id, lobby: { kind: "TEAM" } },
    select: { lobbyId: true },
  });
  for (const m of memberships) {
    pushTo(lobbyChannel(m.lobbyId), "location:offline", { userId: user.id });
  }

  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const lobbyId = searchParams.get("lobbyId");

  if (!lobbyId) return NextResponse.json({ error: "Багаа сонгоно уу" }, { status: 400 });

  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
    select: { lobby: { select: { kind: true } } },
  });
  if (!member) return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  if (member.lobby.kind !== "TEAM") return NextResponse.json({ error: NO_MAP }, { status: 403 });

  // ── FOG OF WAR CHECK ──
  // Current user must have visibleUntil > now() to see others
  const myLocation = await prisma.userLocation.findUnique({
    where: { userId: user.id },
  });

  const canSeeOthers = myLocation && myLocation.visibleUntil > new Date();

  if (!canSeeOthers) {
    return NextResponse.json({
      locations: [],
      fogOfWar: true,
      message: "Quest-ээ батлуулбал газрын зураг 1 цаг нээгдэнэ",
    });
  }

  // Get lobby members' locations (only those who are sharing AND also have fog cleared)
  const members = await prisma.lobbyMember.findMany({
    where: { lobbyId, userId: { notIn: await blockedEitherWay(user.id) } },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          equippedFrameValue: true,
          locations: true,
        },
      },
    },
  });

  const now = new Date();
  // A phone that died never said that it stopped. Without this, its last place would come back with the next approved quest.
  const silentSince = new Date(now.getTime() - PLACE_MS);
  const locations = members.flatMap(({ user: u }) => {
    const loc = u.locations;
    if (!loc || !loc.sharing || loc.visibleUntil <= now || !loc.placeAt || loc.placeAt < silentSince) return [];
    return {
      userId: u.id,
      username: u.username,
      displayName: u.displayName,
      avatarUrl: u.avatarUrl,
      equippedFrameValue: u.equippedFrameValue,
      latitude: loc.latitude,
      longitude: loc.longitude,
      accuracy: loc.accuracy ?? null,
      updatedAt: loc.placeAt.toISOString(),
    };
  });

  return NextResponse.json({
    locations,
    fogOfWar: false,
    visibleUntil: myLocation.visibleUntil,
  });
}
