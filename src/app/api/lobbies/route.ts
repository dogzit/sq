import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { checkAchievements } from "@/lib/achievements";
import { SOON_ANSWER, isClosed } from "@/lib/features";
import { keepAlive } from "@/lib/keep-alive";
import { isMinor } from "@/lib/legal";
import { freshCode } from "@/lib/lobbies";
import { notifyAdmins } from "@/lib/notifications";
import { fillDailyQuests } from "@/lib/quests";
import { rateLimit } from "@/lib/rate-limit";
import { secretBriefs } from "@/lib/secret";
import { lobbyCreateSchema } from "@/lib/validations";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const [lobbies, secrets] = await Promise.all([
    prisma.lobby.findMany({
      where: {
        members: { some: { userId: user.id } },
      },
      // How to check a class is for the admins only
      omit: { checkNote: true },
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
    }),
    secretBriefs(user.id),
  ]);

  // In a class only its teacher hands out the code
  const hides = (l: (typeof lobbies)[number]) => l.kind === "CLASSROOM" && !l.members.some((m) => m.userId === user.id && m.role !== "MEMBER");
  return NextResponse.json({ lobbies: lobbies.map((l) => ({ ...l, code: hides(l) ? null : l.code, secret: secrets.get(l.id) ?? null })) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = lobbyCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { name, classroom, family } = parsed.data;
  if (classroom && isClosed("classes", user)) return NextResponse.json({ error: SOON_ANSWER }, { status: 403 });
  if (classroom && isMinor(user.birthDate)) {
    return NextResponse.json({ error: "Ангийг багш нь үүсгэнэ. Багшдаа хэлээрэй" }, { status: 403 });
  }

  if (!(await rateLimit(`lobby:${user.id}`, { maxRequests: 5, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өдөрт 5-аас олон баг үүсгэхгүй. Маргааш дахин оролдоно уу" }, { status: 429 });
  }

  const lobby = await prisma.lobby.create({
    data: {
      name,
      code: await freshCode(),
      ownerId: user.id,
      ...(family && { kind: "FAMILY" }),
      ...(classroom && { kind: "CLASSROOM", school: classroom.school, checkNote: classroom.note }),
      members: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
    omit: { checkNote: true },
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
  if (classroom) {
    notifyAdmins({ type: "class_request", title: "🏫 Анги батлуулах хүсэлт", body: `${name}, ${classroom.school}`, metadata: { lobbyId: lobby.id }, excludeUserId: user.id }).catch(() => {});
  }

  return NextResponse.json({ lobby }, { status: 201 });
}
