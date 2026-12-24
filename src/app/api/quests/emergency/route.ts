import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendEmergencyQuestEmail } from "@/lib/email";
import { noticeAddresses } from "@/lib/mail-budget";
import { keepAlive } from "@/lib/keep-alive";
import { mongoliaStartOfDay } from "@/lib/mongolia-time";
import { notifyLobbyMembers } from "@/lib/notifications";
import { emergencySchema } from "@/lib/validations";

const emergencyQuests = [
  { title: "Галзуу бүжиг", description: "Байгаа газраа 15 секунд бүжиглэж бичлэг хий. Яг одоо!", xpReward: 200, difficulty: "LEGENDARY", pillar: "MOVE" },
  { title: "Улаан ан", description: "15 минутын дотор 5 улаан зүйл олж нэг кадрт багтаа.", xpReward: 150, difficulty: "HARD", pillar: "EXPLORE" },
  { title: "Яаралтай магтаал", description: "Яг одоо нэг найз руугаа залгаж, хамгийн дуулиантай магтаалаа хэл. Ярианы үеэр зураг ав.", xpReward: 120, difficulty: "MEDIUM", pillar: "CONNECT" },
  { title: "Таван минутын зураг", description: "Одоогийн сэтгэл санаагаа 5 минутад цаасан дээр зур. Утас хэрэглэхгүй.", xpReward: 130, difficulty: "HARD", pillar: "CREATE" },
  { title: "Тэнгэрийн гарчиг", description: "Цонхоор эсвэл гарч яг одоогийн тэнгэрийг зураг аваад киноны нэр өг.", xpReward: 100, difficulty: "MEDIUM", pillar: "EXPLORE" },
  { title: "15 минутын баатар", description: "Хажууд чинь байгаа хүнд яг одоо нэг юмаар тусал. Юу хийснээ зурагтай харуул.", xpReward: 140, difficulty: "HARD", pillar: "KIND" },
] as const;

const DURATION_MIN = 15;
/** Every emergency quest calls the whole lobby, so keep them rare. */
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
      pillar: template.pillar,
      minutes: DURATION_MIN,
      questType: "EMERGENCY",
      expiresAt: new Date(Date.now() + DURATION_MIN * 60 * 1000),
      lobbyId,
    },
  });

  const lobbyWithMembers = await prisma.lobby.findUnique({
    where: { id: lobbyId },
    select: {
      name: true,
      kind: true,
      members: {
        where: { userId: { not: user.id } },
        select: { userId: true },
      },
    },
  });

  // In-app and web push for everyone. Members without push also get the special email below
  notifyLobbyMembers({
    lobbyId,
    excludeUserId: user.id,
    type: "quest_assigned",
    title: `⚡ Яаралтай: ${template.title}`,
    body: `${DURATION_MIN} минутын дотор! ${template.description}`,
    metadata: { questId: quest.id, lobbyId },
  }).catch(() => {});

  // Forty letters would eat the mailbox limit of the day, so a class gets none
  if (lobbyWithMembers?.kind === "TEAM") {
    const email = async () => {
      const addresses = await noticeAddresses(lobbyWithMembers.members.map((m) => m.userId));
      if (addresses.size === 0) return;
      await sendEmergencyQuestEmail([...addresses.values()], `⚡ ${template.title}`, template.description, lobbyWithMembers.name, DURATION_MIN);
    };
    keepAlive(email());
  }

  return NextResponse.json({ quest }, { status: 201 });
}
