import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TEACHER_ONLY } from "@/lib/classroom-rules";
import { mongoliaEndOfDay, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { generateQuests } from "@/lib/ai-quest";
import { lobbyBrief, questFields } from "@/lib/quests";

const QUESTS_PER_REQUEST = 3;
/** Daily cap per lobby, counting the 5 that the morning cron adds. Each one costs an AI call. */
const MAX_AI_QUESTS_PER_DAY = 14;

export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await request.json().catch(() => ({}));
  if (typeof lobbyId !== "string" || !lobbyId) {
    return NextResponse.json({ error: "Багаа сонгоно уу" }, { status: 400 });
  }

  // Зөвхөн lobby-ийн гишүүн л generate хийж чадна
  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
    select: { role: true, lobby: { select: { kind: true } } },
  });
  if (!member) {
    return NextResponse.json({ error: "Чи энэ багт байхгүй байна" }, { status: 403 });
  }
  if (member.role === "MEMBER" && member.lobby.kind === "CLASSROOM") return NextResponse.json({ error: TEACHER_ONLY }, { status: 403 });

  const createdToday = await prisma.quest.count({
    where: { lobbyId, isAiGenerated: true, createdAt: { gte: mongoliaStartOfDay() } },
  });
  if (createdToday >= MAX_AI_QUESTS_PER_DAY) {
    return NextResponse.json(
      { error: "Өнөөдөр хангалттай quest гарсан. Маргааш өглөө шинэ нь ирнэ" },
      { status: 429 },
    );
  }

  const quests = await generateQuests(QUESTS_PER_REQUEST, await lobbyBrief(lobbyId));
  if (quests.length === 0) {
    return NextResponse.json(
      { error: "Шинэ quest гарсангүй. Дахин оролдоно уу" },
      { status: 502 },
    );
  }

  const endOfDay = mongoliaEndOfDay();

  const created = await prisma.$transaction(
    quests.map((q) =>
      prisma.quest.create({
        data: { ...questFields(q), questType: "DAILY", expiresAt: endOfDay, lobbyId },
      }),
    ),
  );

  return NextResponse.json({ quests: created }, { status: 201 });
}
