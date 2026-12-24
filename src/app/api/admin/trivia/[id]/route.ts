import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { checkAchievements } from "@/lib/achievements";
import { addReward } from "@/lib/economy";
import { keepAlive } from "@/lib/keep-alive";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const { action, rejectReason } = body ?? {};

  if (action !== "APPROVE" && action !== "REJECT") {
    return NextResponse.json({ error: "action нь APPROVE/REJECT байх" }, { status: 400 });
  }

  const existing = await prisma.triviaQuestion.findUnique({
    where: { id },
    select: { creatorId: true, question: true, status: true, xpReward: true, coinReward: true },
  });
  if (!existing) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  if (existing.status !== "PENDING") {
    return NextResponse.json({ error: "Аль хэдийн шийдэгдсэн байна" }, { status: 409 });
  }

  const isApprove = action === "APPROVE";

  const creatorReward = isApprove
    ? { xp: existing.xpReward, coins: existing.coinReward }
    : null;

  const short = existing.question.length > 60 ? `${existing.question.slice(0, 60)}…` : existing.question;
  const notifBody = isApprove
    ? `"${short}" одоо бүгдэд харагдана.${
        creatorReward ? ` +${creatorReward.xp} XP, +${creatorReward.coins} coin` : ""
      }`
    : `"${short}" асуултыг авсангүй${rejectReason ? `: ${rejectReason}` : "."}`;

  const claimed = await prisma.$transaction(async (tx) => {
    // Claim the question first. A second click matches nothing and pays nothing.
    const claim = await tx.triviaQuestion.updateMany({
      where: { id, status: "PENDING" },
      data: {
        status: isApprove ? "APPROVED" : "REJECTED",
        rejectReason: isApprove ? null : (typeof rejectReason === "string" ? rejectReason : null),
        reviewedAt: new Date(),
        reviewedById: user.id,
      },
    });
    if (claim.count === 0) return false;
    if (!existing.creatorId) return true;
    if (creatorReward) await addReward(tx, existing.creatorId, creatorReward);
    await tx.notification.create({
      data: {
        userId: existing.creatorId,
        type: isApprove ? "TRIVIA_APPROVED" : "TRIVIA_REJECTED",
        title: isApprove ? "✅ Асуулт чинь батлагдлаа" : "Асуултаа засаад дахин илгээгээрэй",
        body: notifBody,
      },
    });
    return true;
  });
  if (!claimed) {
    return NextResponse.json({ error: "Аль хэдийн шийдэгдсэн байна" }, { status: 409 });
  }

  if (isApprove && existing.creatorId) keepAlive(checkAchievements(existing.creatorId, { authored: true }));
  return NextResponse.json({ success: true, action, creatorReward });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { id } = await params;
  const { count } = await prisma.triviaQuestion.deleteMany({ where: { id } });
  if (count === 0) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  return NextResponse.json({ success: true });
}
