import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TEACHER_ONLY } from "@/lib/classroom-rules";
import { generateQuests } from "@/lib/ai-quest";
import { lobbyBrief, questFields } from "@/lib/quests";

export const maxDuration = 60;

/** Swap an open team quest for a new one. Costs one dice, or with `golden: true` one golden dice. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ questId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { questId } = await params;
  const golden = (await request.json().catch(() => null))?.golden === true;

  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest) return NextResponse.json({ error: "Quest олдсонгүй" }, { status: 404 });
  if (quest.status !== "ACTIVE" || quest.expiresAt <= new Date()) {
    return NextResponse.json({ error: "Энэ quest дууссан байна" }, { status: 400 });
  }
  if (!quest.lobbyId) {
    return NextResponse.json({ error: "Зөвхөн багийн quest-ийг солино" }, { status: 400 });
  }
  if (quest.eventId) {
    return NextResponse.json({ error: "Event-ийн quest-ийг солих боломжгүй" }, { status: 400 });
  }

  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId: quest.lobbyId } },
    select: { role: true, lobby: { select: { kind: true } } },
  });
  if (!member) return NextResponse.json({ error: "Чи энэ багт байхгүй байна" }, { status: 403 });
  // One student must not take today's quest from forty others
  if (member.role === "MEMBER" && member.lobby.kind === "CLASSROOM") return NextResponse.json({ error: TEACHER_ONLY }, { status: 403 });

  // User must not have already submitted to this quest (otherwise their submission
  // would orphan).
  const mySubmission = await prisma.questSubmission.findUnique({
    where: { userId_questId: { userId: user.id, questId } },
    select: { id: true },
  });
  if (mySubmission) {
    return NextResponse.json(
      { error: "Зураг илгээсэн quest-ээ солих боломжгүй" },
      { status: 400 }
    );
  }

  // Atomically consume a QUEST_REROLL purchase belonging to the user.
  const reroll = await prisma.userShopItem.findFirst({
    where: { userId: user.id, used: false, item: { itemType: "QUEST_REROLL", value: golden ? "hard" : { not: "hard" } } },
    orderBy: { createdAt: "asc" },
  });
  if (!reroll) {
    return NextResponse.json({ error: golden ? "Алтан шоо алга. Дэлгүүрээс ав" : "Шоо алга. Дэлгүүрээс ав" }, { status: 400 });
  }

  const consumed = await prisma.userShopItem.updateMany({
    where: { id: reroll.id, used: false },
    data: { used: true },
  });
  if (consumed.count === 0) {
    return NextResponse.json({ error: "Энэ шоог аль хэдийн хаячихсан байна" }, { status: 409 });
  }

  // Generate a new quest via AI
  let aiQuest;
  try {
    [aiQuest] = await generateQuests(1, { ...(await lobbyBrief(quest.lobbyId)), hard: golden });
  } catch {
    // Refund the reroll on AI failure
    await prisma.userShopItem.update({
      where: { id: reroll.id },
      data: { used: false },
    });
    return NextResponse.json({ error: "Шинэ quest гарсангүй. Шоо чинь буцаад орлоо" }, { status: 502 });
  }

  const newQuest = await prisma.$transaction(async (tx) => {
    // Cancel the old quest (only if no one has submitted to it yet).
    const subCount = await tx.questSubmission.count({ where: { questId } });
    if (subCount === 0) {
      await tx.quest.update({
        where: { id: questId },
        data: { status: "EXPIRED" },
      });
    }
    return tx.quest.create({
      data: {
        ...questFields(aiQuest),
        questType: quest.questType,
        expiresAt: quest.expiresAt,
        lobbyId: quest.lobbyId,
      },
    });
  });

  return NextResponse.json({ quest: newQuest }, { status: 201 });
}
