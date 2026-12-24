import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { checkAchievements } from "@/lib/achievements";
import { addReward } from "@/lib/economy";
import { keepAlive } from "@/lib/keep-alive";

const APPROVED_QUEST_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 хоног

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const { action, rejectReason } = body ?? {};

  if (action !== "APPROVE" && action !== "REJECT") {
    return NextResponse.json(
      { error: "action нь APPROVE/REJECT байх" },
      { status: 400 },
    );
  }

  // 1. Шалгаж буй Template-ээ баазаас хайж олох
  const existing = await prisma.questTemplate.findUnique({
    where: { id },
    select: {
      creatorId: true,
      title: true,
      description: true,
      xpReward: true,
      coinReward: true,
      pillar: true,
      difficulty: true,
      status: true,
    },
  });

  if (!existing)
    return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  if (existing.status !== "PENDING") {
    return NextResponse.json(
      { error: "Аль хэдийн шийдэгдсэн байна" },
      { status: 409 },
    );
  }

  const isApprove = action === "APPROVE";

  try {
    // 2. Interactive Transaction ашиглан бүх үйлдлийг нэг дор ажиллуулах
    const result = await prisma.$transaction(async (tx) => {
      let createdQuestId: string | null = null;
      let creatorReward: { xp: number; coins: number } | null = null;

      // Claim the template first. A second click matches nothing and pays nothing.
      const claim = await tx.questTemplate.updateMany({
        where: { id, status: "PENDING" },
        data: { status: isApprove ? "APPROVED" : "REJECTED" },
      });
      if (claim.count === 0) return null;

      if (isApprove) {
        // [ГОЛ ХЭСЭГ]: Quest хүснэгт рүү шинээр мэдээлэл оруулж байна
        const quest = await tx.quest.create({
          data: {
            title: existing.title,
            description: existing.description,
            xpReward: existing.xpReward,
            coinReward: existing.coinReward,
            difficulty: existing.difficulty,
            pillar: existing.pillar,
            questType: "DAILY",
            status: "ACTIVE", // Сонголт: ACTIVE болгож шууд харагдуулна
            expiresAt: new Date(Date.now() + APPROVED_QUEST_DURATION_MS),
            isAiGenerated: false,
          },
        });
        createdQuestId = quest.id;

        // Хөгжүүлэгчид (үүсгэгчид) урамшуулал оноох
        await addReward(tx, existing.creatorId, {
          xp: existing.xpReward,
          coins: existing.coinReward,
        });
        creatorReward = { xp: existing.xpReward, coins: existing.coinReward };
      }

      // Мэдэгдлийн текст бэлдэх
      const notifBody = isApprove
        ? `"${existing.title}" одоо бүгдэд харагдана.${
            creatorReward
              ? ` +${creatorReward.xp} XP, +${creatorReward.coins} coin`
              : ""
          }`
        : `"${existing.title}" quest-ийг авсангүй${rejectReason ? `: ${rejectReason}` : "."}`;

      // Template-ийн төлөвийг шинэчлэх (Quest-тэй холбох)
      await tx.questTemplate.update({
        where: { id },
        data: {
          status: isApprove ? "APPROVED" : "REJECTED",
          rejectReason: isApprove
            ? null
            : typeof rejectReason === "string"
              ? rejectReason
              : null,
          reviewedAt: new Date(),
          reviewedById: user.id,
          approvedQuestId: createdQuestId, // Энд Quest-ийн ID холбогдож байна
        },
      });

      // Мэдэгдэл үүсгэх
      await tx.notification.create({
        data: {
          userId: existing.creatorId,
          type: isApprove
            ? "QUEST_TEMPLATE_APPROVED"
            : "QUEST_TEMPLATE_REJECTED",
          title: isApprove ? "✅ Quest чинь батлагдлаа" : "Quest-ээ засаад дахин илгээгээрэй",
          body: notifBody,
          metadata: createdQuestId ? { questId: createdQuestId } : undefined,
        },
      });

      return { createdQuestId, creatorReward };
    });

    if (!result) {
      return NextResponse.json({ error: "Аль хэдийн шийдэгдсэн байна" }, { status: 409 });
    }
    if (isApprove) keepAlive(checkAchievements(existing.creatorId, { authored: true }));
    return NextResponse.json({ success: true, action, ...result });
  } catch (error) {
    console.error("Quest approval error:", error);
    return NextResponse.json(
      { error: "Баазад өгөгдөл оруулахад алдаа гарлаа" },
      { status: 500 },
    );
  }
}
