import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { blockedByMe } from "@/lib/blocks";
import { canAccessQuest, isLobbyMember } from "@/lib/access";
import { pickJury } from "@/lib/classroom";
import { activePair, otherOf, sideOf, touchToday } from "@/lib/pair";
import { isUniqueViolation } from "@/lib/db-errors";
import { createNotification, notifyLobbyMembers } from "@/lib/notifications";
import { keepAlive } from "@/lib/keep-alive";
import {
  PAIR_VOTE_WINDOW_MS,
  VOTE_WINDOW_MS,
  announceVerdict,
  applyVerdict,
  canRetry,
  lockSubmission,
  resolveExpiredSubmissions,
} from "@/lib/submissions";
import { areFreshUploads, deleteMedia, listSubmissionMedia, mediaOf } from "@/lib/user-media";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });

  const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";
  const questId = typeof body.questId === "string" ? body.questId.trim() : "";
  const caption = typeof body.caption === "string" ? body.caption.trim().slice(0, 500) || null : null;
  const extraMediaUrls: string[] = Array.isArray(body.extraMediaUrls)
    ? body.extraMediaUrls
        .filter((u: unknown): u is string => typeof u === "string")
        .map((u: string) => u.trim())
        .filter((u: string) => u.length > 0)
        .slice(0, 9)
    : [];

  if (!mediaUrl) return NextResponse.json({ error: "mediaUrl шаардлагатай" }, { status: 400 });
  if (!questId) return NextResponse.json({ error: "questId шаардлагатай" }, { status: 400 });

  // Ensure URL came from our Cloudinary cloud (prevent abuse)
  const media = mediaOf(mediaUrl);
  if (!media) return NextResponse.json({ error: "Буруу media URL" }, { status: 400 });
  const mediaType = media.type === "video" ? "VIDEO" : "IMAGE";
  // Videos cannot have extra photos (UI is single-file for video)
  const finalExtraMediaUrls = mediaType === "VIDEO" ? [] : extraMediaUrls;
  if (finalExtraMediaUrls.some((u) => mediaOf(u)?.type !== "image")) {
    return NextResponse.json({ error: "Буруу нэмэлт media URL" }, { status: 400 });
  }

  const quest = await prisma.quest.findUnique({ where: { id: questId }, include: { lobby: { select: { kind: true } } } });
  if (!quest || quest.status !== "ACTIVE" || (quest.forUserId && quest.forUserId !== user.id)) {
    return NextResponse.json({ error: "Quest олдсонгүй эсвэл идэвхгүй" }, { status: 404 });
  }
  if (quest.lobbyId && !(await isLobbyMember(user.id, quest.lobbyId))) {
    return NextResponse.json({ error: "Чи энэ багт байхгүй байна" }, { status: 403 });
  }
  const pair = quest.pairId ? await activePair(user.id) : null;
  if (quest.pairId && pair?.id !== quest.pairId) return NextResponse.json({ error: "Quest олдсонгүй эсвэл идэвхгүй" }, { status: 404 });
  if (quest.expiresAt <= new Date()) {
    return NextResponse.json({ error: "Quest-ийн хугацаа дууссан" }, { status: 410 });
  }

  const existing = await prisma.questSubmission.findUnique({
    where: { userId_questId: { userId: user.id, questId } },
  });
  const retry = !!existing && canRetry(existing, quest);
  if (existing && !retry) {
    return NextResponse.json({ error: "Аль хэдийн илгээсэн байна" }, { status: 409 });
  }
  if (!(await areFreshUploads([mediaUrl, ...finalExtraMediaUrls]))) {
    return NextResponse.json({ error: "Энэ зургийг өмнө нь ашигласан байна. Шинэ зураг аваарай" }, { status: 400 });
  }

  const isVideo = mediaType === "VIDEO";
  const data = {
    mediaUrl,
    extraMediaUrls: finalExtraMediaUrls,
    mediaType,
    caption,
    userId: user.id,
    questId,
  } as const;

  /** Write the photo and open the vote. The second try replaces the first one, with its files and votes. */
  async function openVote(windowMs: number) {
    const fields = { ...data, vetoStatus: "PENDING" as const, vetoDeadline: new Date(Date.now() + windowMs) };
    if (!existing) return prisma.questSubmission.create({ data: fields });
    const old = await listSubmissionMedia({ id: existing.id });
    const submission = await prisma.$transaction(async (tx) => {
      // Re-check under the lock: a late vote or a second request may have come first
      const locked = await lockSubmission(tx, existing.id);
      if (!locked || !canRetry(locked, locked.quest)) return null;
      await tx.vetoVote.deleteMany({ where: { submissionId: existing.id } });
      return tx.questSubmission.update({
        where: { id: existing.id },
        data: { ...fields, retried: true, approveCount: 0, rejectCount: 0, revision: { increment: 1 } },
      });
    });
    if (submission) keepAlive(deleteMedia(old));
    return submission;
  }
  const sentAlready = () => NextResponse.json({ error: "Аль хэдийн илгээсэн байна" }, { status: 409 });
  const how = `${isVideo ? "бичлэгээ" : "зургаа"} ${retry ? "дахин " : ""}илгээлээ`;

  try {
    if (quest.lobbyId) {
      const submission = await openVote(VOTE_WINDOW_MS);
      if (!submission) return sentAlready();

      notifyLobbyMembers({
        lobbyId: quest.lobbyId,
        excludeUserId: user.id,
        only: quest.lobby?.kind === "CLASSROOM" ? await pickJury(quest.lobbyId, user.id) : undefined,
        type: "vote_needed",
        title: "Чиний санал хэрэгтэй",
        body: `${user.displayName} "${quest.title}" quest-ийн ${how}. Үнэхээр хийсэн үү?`,
        metadata: { questId, submissionId: submission.id },
      }).catch(() => {});

      return NextResponse.json({ submission, pending: true }, { status: 201 });
    }

    if (pair) {
      const submission = await openVote(PAIR_VOTE_WINDOW_MS);
      if (!submission) return sentAlready();
      await touchToday(pair, sideOf(pair, user.id));
      createNotification({
        userId: otherOf(pair, user.id),
        type: "vote_needed",
        title: "📸 Болзооны зураг ирлээ",
        body: `${user.displayName} "${quest.title}" болзооны ${how}. Баталж өгөөрэй`,
        metadata: { questId, submissionId: submission.id },
        fromUserId: user.id,
      }).catch(() => {});
      return NextResponse.json({ submission, pending: true }, { status: 201 });
    }

    // Global quest: nobody votes, so the reward is paid with the submission itself.
    // The unique (userId, questId) row is written first, so a second request cannot be paid.
    const { submission, outcome } = await prisma.$transaction(async (tx) => {
      const { id } = await tx.questSubmission.create({ data, select: { id: true } });
      const locked = await lockSubmission(tx, id);
      if (!locked) throw new Error("Submission not found after create");
      const outcome = await applyVerdict(tx, locked, "APPROVED");
      const submission = await tx.questSubmission.findUniqueOrThrow({ where: { id } });
      return { submission, outcome };
    });
    announceVerdict(outcome);
    return NextResponse.json({ submission }, { status: 201 });
  } catch (e) {
    if (isUniqueViolation(e)) return sentAlready();
    throw e;
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const questId = searchParams.get("questId");

  if (questId) {
    const quest = await prisma.quest.findUnique({ where: { id: questId }, select: { lobbyId: true, forUserId: true, pairId: true } });
    if (!quest || !(await canAccessQuest(user, quest))) {
      return NextResponse.json({ error: "Quest олдсонгүй" }, { status: 404 });
    }
  }

  // Auto-resolve expired PENDING submissions (3hr deadline passed)
  await resolveExpiredSubmissions(questId ? { questId } : { userId: user.id });

  const hidden = { notIn: await blockedByMe(user.id) };
  const rows = await prisma.questSubmission.findMany({
    where: questId ? { questId, userId: hidden } : { userId: user.id },
    include: {
      quest: true,
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
      // All votes are visible to lobby members so voters are accountable.
      votes: {
        select: {
          verdict: true,
          voterId: true,
          createdAt: true,
          voter: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              equippedFrameValue: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      comments: {
        where: { userId: hidden },
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
        },
      },
      _count: { select: { votes: true, comments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ submissions: rows.map((r) => ({ ...r, canRetry: r.userId === user.id && canRetry(r, r.quest) })) });
}
