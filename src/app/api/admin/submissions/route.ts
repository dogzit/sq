import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import {
  VOTE_WINDOW_MS,
  announceVerdict,
  applyVerdict,
  lockSubmission,
  revertReward,
} from "@/lib/submissions";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const submissions = await prisma.questSubmission.findMany({
    where:
      status === "PENDING" || status === "APPROVED" || status === "REJECTED"
        ? { vetoStatus: status }
        : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      mediaUrl: true,
      mediaType: true,
      caption: true,
      vetoStatus: true,
      vetoDeadline: true,
      approveCount: true,
      rejectCount: true,
      xpAwarded: true,
      coinsAwarded: true,
      createdAt: true,
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      quest: { select: { id: true, title: true } },
    },
  });

  return NextResponse.json({ submissions });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { id, vetoStatus } = await req.json().catch(() => ({}));
  const valid = ["PENDING", "APPROVED", "REJECTED"];
  if (typeof id !== "string" || !valid.includes(vetoStatus)) {
    return NextResponse.json({ error: "id болон vetoStatus шаардлагатай" }, { status: 400 });
  }

  // XP and coins follow the status. An admin verdict is final (no deadline);
  // sending a submission back to PENDING opens a new vote window.
  const outcome = await prisma.$transaction(async (tx) => {
    const sub = await lockSubmission(tx, id);
    if (!sub) return null;
    return applyVerdict(tx, sub, vetoStatus, {
      vetoDeadline: vetoStatus === "PENDING" ? new Date(Date.now() + VOTE_WINDOW_MS) : null,
    });
  });
  if (!outcome) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  announceVerdict(outcome);

  const updated = await prisma.questSubmission.findUnique({ where: { id } });
  return NextResponse.json({ updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "id шаардлагатай" }, { status: 400 });

  // A deleted submission frees the quest for a new one, so its reward goes back too.
  const deleted = await prisma.$transaction(async (tx) => {
    const sub = await lockSubmission(tx, id);
    if (!sub) return false;
    if (sub.vetoStatus === "APPROVED") await revertReward(tx, sub);
    await tx.albumPhoto.deleteMany({ where: { submissionId: id } });
    await tx.questSubmission.delete({ where: { id } });
    return true;
  });
  if (!deleted) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
