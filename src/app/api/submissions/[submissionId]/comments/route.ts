import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { blockedByMe } from "@/lib/blocks";
import { canAccessQuest } from "@/lib/access";
import { createNotification } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";

const MAX_LEN = 300;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId } = await params;

  const submission = await prisma.questSubmission.findUnique({
    where: { id: submissionId },
    select: { quest: { select: { lobbyId: true, forUserId: true, pairId: true } } },
  });
  if (!submission || !(await canAccessQuest(user, submission.quest))) {
    return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  }

  const comments = await prisma.submissionComment.findMany({
    where: { submissionId, userId: { notIn: await blockedByMe(user.id) } },
    orderBy: { createdAt: "asc" },
    include: {
      user: {
        select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true },
      },
    },
  });

  return NextResponse.json({ comments });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId } = await params;
  const json = await request.json().catch(() => null);
  const body = typeof json?.body === "string" ? json.body.trim() : "";
  if (!body) return NextResponse.json({ error: "Хоосон сэтгэгдэл" }, { status: 400 });
  if (body.length > MAX_LEN) {
    return NextResponse.json({ error: `${MAX_LEN} тэмдэгтээс ихгүй` }, { status: 400 });
  }

  const submission = await prisma.questSubmission.findUnique({
    where: { id: submissionId },
    select: { id: true, userId: true, quest: { select: { id: true, title: true, lobbyId: true, forUserId: true, pairId: true } } },
  });
  if (!submission || !(await canAccessQuest(user, submission.quest))) {
    return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  }

  if (!(await rateLimit(`comment:${user.id}`, { maxRequests: 30, windowMs: 60_000 })).success) {
    return NextResponse.json({ error: "Жаахан удаан бичээрэй" }, { status: 429 });
  }

  const comment = await prisma.submissionComment.create({
    data: { submissionId, userId: user.id, body },
    include: {
      user: {
        select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true },
      },
    },
  });

  if (submission.userId !== user.id) {
    createNotification({
      userId: submission.userId,
      type: "submission_comment",
      title: "💬 Шинэ сэтгэгдэл",
      body: `${user.displayName}: ${body.slice(0, 80)}`,
      metadata: { questId: submission.quest.id, submissionId },
      fromUserId: user.id,
    }).catch(() => {});
  }

  return NextResponse.json({ comment }, { status: 201 });
}
