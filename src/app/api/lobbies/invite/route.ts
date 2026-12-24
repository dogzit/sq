import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isBlocked } from "@/lib/blocks";
import { TEACHER_ONLY } from "@/lib/classroom-rules";
import { canReach } from "@/lib/contact";
import { joinLobby } from "@/lib/lobbies";
import { createNotification } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";

const inviteSchema = z.object({
  lobbyId: z.string().min(1),
  // The input shows "@username", so accept the @ as well
  username: z.string().trim().transform((v) => v.replace(/^@/, "")).pipe(z.string().min(1)),
});

const respondSchema = z.object({
  inviteId: z.string().min(1),
  action: z.enum(["accept", "decline"]),
});

// Send invite
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const { lobbyId, username } = parsed.data;

  // Verify sender is member
  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
    include: { lobby: { select: { kind: true } } },
  });
  if (!member) return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  if (member.role === "MEMBER" && member.lobby.kind === "CLASSROOM") return NextResponse.json({ error: TEACHER_ONLY }, { status: 403 });

  // Find target user
  const target = await prisma.user.findUnique({ where: { username } });
  if (!target) return NextResponse.json({ error: "Хэрэглэгч олдсонгүй" }, { status: 404 });

  if (target.id === user.id) return NextResponse.json({ error: "Өөрийгөө урих боломжгүй" }, { status: 400 });
  const removed = (await prisma.lobbyRemoval.count({ where: { lobbyId, userId: target.id } })) > 0;
  // Whoever was in the team before is no stranger to its leader
  const known = removed && member.role !== "MEMBER";
  // The same words for a block and for the age rule, so that neither is given away
  if ((await isBlocked(user.id, target.id)) || !(known || (await canReach(user, target)))) {
    return NextResponse.json({ error: "Энэ хүнийг нэрээр нь урих боломжгүй" }, { status: 403 });
  }

  // Check if already member
  const existingMember = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: target.id, lobbyId } },
  });
  if (existingMember) return NextResponse.json({ error: "Аль хэдийн гишүүн байна" }, { status: 409 });

  // Check existing pending invite
  const existingInvite = await prisma.lobbyInvite.findFirst({
    where: { receiverId: target.id, lobbyId, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (existingInvite) return NextResponse.json({ error: "Урилга аль хэдийн илгээсэн байна" }, { status: 409 });

  const saidNo = await prisma.lobbyInvite.count({
    where: { receiverId: target.id, lobbyId, status: "DECLINED", createdAt: { gt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
  });
  if (saidNo) return NextResponse.json({ error: "Энэ хүн саяхан татгалзсан. Дараа дахин урьж болно" }, { status: 409 });
  if (member.role === "MEMBER" && removed) {
    return NextResponse.json({ error: "Энэ хүнийг багаас хассан. Зөвхөн ахлагч дахин урина" }, { status: 403 });
  }
  if (!(await rateLimit(`invite:${user.id}`, { maxRequests: 30, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өнөөдөр олон хүн урьсан байна. Кодоо илгээгээрэй" }, { status: 429 });
  }

  const invite = await prisma.lobbyInvite.create({
    data: {
      senderId: user.id,
      receiverId: target.id,
      lobbyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },
    include: {
      receiver: { select: { username: true, displayName: true } },
      lobby: { select: { name: true } },
    },
  });

  createNotification({
    userId: target.id,
    type: "lobby_invite",
    title: "📩 Багт урьж байна",
    body: `${user.displayName} чамайг "${invite.lobby.name}" багтаа урьлаа`,
    metadata: { inviteId: invite.id, lobbyId },
    fromUserId: user.id,
  }).catch(() => {});

  return NextResponse.json({ invite }, { status: 201 });
}

// Respond to invite (accept/decline)
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const { inviteId, action } = parsed.data;

  const invite = await prisma.lobbyInvite.findUnique({
    where: { id: inviteId },
  });

  if (!invite || invite.receiverId !== user.id) {
    return NextResponse.json({ error: "Урилга олдсонгүй" }, { status: 404 });
  }

  if (invite.status !== "PENDING") {
    return NextResponse.json({ error: "Урилгад аль хэдийн хариулсан байна" }, { status: 400 });
  }

  if (invite.expiresAt < new Date()) {
    await prisma.lobbyInvite.update({ where: { id: inviteId }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Урилгын хугацаа дууссан байна" }, { status: 400 });
  }

  if (action === "decline") {
    await prisma.lobbyInvite.update({ where: { id: inviteId }, data: { status: "DECLINED" } });
    return NextResponse.json({ status: "declined" });
  }

  // Accept (joinLobby also marks the invite as accepted)
  const result = await joinLobby(user.id, invite.lobbyId, { invited: true });
  if (result === "not-found") {
    return NextResponse.json({ error: "Энэ баг байхгүй болсон байна" }, { status: 404 });
  }
  if (result === "full") {
    return NextResponse.json({ error: "Энэ баг дүүрсэн байна" }, { status: 400 });
  }

  return NextResponse.json({ status: "accepted", lobbyId: invite.lobbyId });
}

// Get pending invites for current user
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const invites = await prisma.lobbyInvite.findMany({
    where: { receiverId: user.id, status: "PENDING", expiresAt: { gt: new Date() } },
    include: {
      sender: { select: { username: true, displayName: true } },
      lobby: { select: { id: true, name: true, _count: { select: { members: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ invites });
}
