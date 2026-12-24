import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { checkAchievements } from "@/lib/achievements";
import { keepAlive } from "@/lib/keep-alive";
import { generateLobbyCode } from "@/lib/utils";
import { fillDailyQuests } from "@/lib/quests";
import { rateLimit } from "@/lib/rate-limit";
import { lobbyCreateSchema } from "@/lib/validations";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const lobbies = await prisma.lobby.findMany({
    where: {
      members: { some: { userId: user.id } },
    },
    include: {
      owner: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
      members: {
        include: {
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true, xp: true, equippedFrameValue: true } },
        },
      },
      _count: { select: { quests: { where: { status: "ACTIVE", expiresAt: { gt: new Date() } } } } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ lobbies });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = lobbyCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { name, maxMembers } = parsed.data;

  if (!(await rateLimit(`lobby:${user.id}`, { maxRequests: 5, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өдөрт 5-аас олон баг үүсгэхгүй. Маргааш дахин оролдоно уу" }, { status: 429 });
  }

  let code = generateLobbyCode();
  while (await prisma.lobby.findUnique({ where: { code } })) {
    code = generateLobbyCode();
  }

  const lobby = await prisma.lobby.create({
    data: {
      name,
      code,
      ownerId: user.id,
      ...(maxMembers ? { maxMembers } : {}),
      members: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
    include: {
      owner: { select: { id: true, username: true, displayName: true } },
      members: {
        include: {
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
        },
      },
    },
  });

  // The morning job has already run, so a new team would find an empty board. The pool answers at once.
  await fillDailyQuests(lobby.id, { ai: false }).catch((e) => console.error("First quests failed:", e));
  keepAlive(checkAchievements(user.id, { lobbiesJoined: 1 }));

  return NextResponse.json({ lobby }, { status: 201 });
}
