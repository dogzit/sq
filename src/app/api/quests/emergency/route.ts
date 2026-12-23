import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendEmergencyQuestEmail } from "@/lib/email";
import { keepAlive } from "@/lib/keep-alive";
import { mongoliaStartOfDay } from "@/lib/mongolia-time";
import { notifyLobbyMembers } from "@/lib/notifications";
import { emergencySchema } from "@/lib/validations";

const emergencyQuests = [
  { title: "Flash Mob Dance!", description: "Drop everything and do a 15-second dance — video proof NOW!", xpReward: 200, difficulty: "LEGENDARY" as const },
  { title: "Speed Selfie", description: "Take a creative selfie with something RED in 15 minutes!", xpReward: 150, difficulty: "HARD" as const },
  { title: "Emergency Compliment", description: "Call a friend RIGHT NOW and give them the most dramatic compliment", xpReward: 120, difficulty: "MEDIUM" as const },
  { title: "Instant Art", description: "Draw your current mood in 5 minutes — pen and paper only!", xpReward: 130, difficulty: "HARD" as const },
  { title: "Scream into the Void", description: "Go outside and photograph the sky — add a dramatic caption", xpReward: 100, difficulty: "MEDIUM" as const },
  { title: "Mirror Challenge", description: "Take the most creative mirror selfie you can in 15 minutes", xpReward: 140, difficulty: "HARD" as const },
];

const DURATION_MIN = 15;
/** Every emergency quest emails the whole lobby, so keep them rare. */
const MAX_PER_DAY = 3;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = emergencySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { lobbyId } = parsed.data;

  // Verify user is admin/owner
  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
  });
  if (!member || member.role === "MEMBER") {
    return NextResponse.json({ error: "Зөвхөн админ emergency quest үүсгэх боломжтой" }, { status: 403 });
  }

  const [running, today] = await Promise.all([
    prisma.quest.count({
      where: { lobbyId, questType: "EMERGENCY", status: "ACTIVE", expiresAt: { gt: new Date() } },
    }),
    prisma.quest.count({
      where: { lobbyId, questType: "EMERGENCY", createdAt: { gte: mongoliaStartOfDay() } },
    }),
  ]);
  if (running > 0) {
    return NextResponse.json({ error: "Emergency quest аль хэдийн явагдаж байна" }, { status: 409 });
  }
  if (today >= MAX_PER_DAY) {
    return NextResponse.json({ error: `Өдөрт ${MAX_PER_DAY}-аас олон emergency quest үүсгэхгүй` }, { status: 429 });
  }

  // Pick a random emergency quest
  const template = emergencyQuests[Math.floor(Math.random() * emergencyQuests.length)];

  const quest = await prisma.quest.create({
    data: {
      title: `⚡ ${template.title}`,
      description: template.description,
      xpReward: template.xpReward,
      difficulty: template.difficulty,
      questType: "EMERGENCY",
      expiresAt: new Date(Date.now() + DURATION_MIN * 60 * 1000),
      lobbyId,
    },
  });

  const lobbyWithMembers = await prisma.lobby.findUnique({
    where: { id: lobbyId },
    select: {
      name: true,
      members: {
        where: { userId: { not: user.id } },
        select: { user: { select: { email: true, emailVerified: true } } },
      },
    },
  });

  // In-app and web push for everyone; `email: false` because they get the special email below
  notifyLobbyMembers({
    lobbyId,
    excludeUserId: user.id,
    type: "quest_assigned",
    title: `⚡ EMERGENCY: ${template.title}`,
    body: `${DURATION_MIN} минутын дотор! ${template.description}`,
    metadata: { questId: quest.id, lobbyId },
    email: false,
  }).catch(() => {});

  if (lobbyWithMembers) {
    const emails = lobbyWithMembers.members.filter((m) => m.user.emailVerified).map((m) => m.user.email);
    keepAlive(
      sendEmergencyQuestEmail(
        emails,
        `⚡ ${template.title}`,
        template.description,
        lobbyWithMembers.name,
        DURATION_MIN
      )
    );
  }

  return NextResponse.json({ quest }, { status: 201 });
}
