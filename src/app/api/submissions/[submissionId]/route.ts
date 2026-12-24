import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { teaches } from "@/lib/classroom";
import { keepAlive } from "@/lib/keep-alive";
import { createNotification } from "@/lib/notifications";
import { PAIR_VOTE_WINDOW_MS, VOTE_WINDOW_MS, deleteSubmission, lockSubmission } from "@/lib/submissions";
import { areFreshUploads, deleteMedia, listSubmissionMedia, mediaOf } from "@/lib/user-media";

const MAX_EXTRA = 9;

class SubmissionLocked extends Error {}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId } = await params;
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });

  const submission = await prisma.questSubmission.findUnique({
    where: { id: submissionId },
  });
  if (!submission) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  if (submission.userId !== user.id) {
    return NextResponse.json({ error: "Эрх байхгүй" }, { status: 403 });
  }
  if (submission.vetoStatus !== "PENDING") {
    return NextResponse.json(
      { error: "Санал хураалт дууссан тул засах боломжгүй" },
      { status: 409 }
    );
  }

  const data: {
    mediaUrl?: string;
    mediaType?: "IMAGE" | "VIDEO";
    extraMediaUrls?: string[];
    caption?: string | null;
  } = {};

  let mediaChanged = false;

  if (typeof body.mediaUrl === "string") {
    const newMediaUrl = body.mediaUrl.trim();
    if (!newMediaUrl) {
      return NextResponse.json({ error: "mediaUrl шаардлагатай" }, { status: 400 });
    }
    if (newMediaUrl !== submission.mediaUrl) {
      const media = mediaOf(newMediaUrl);
      if (!media) return NextResponse.json({ error: "Буруу media URL" }, { status: 400 });
      data.mediaUrl = newMediaUrl;
      data.mediaType = media.type === "video" ? "VIDEO" : "IMAGE";
      mediaChanged = true;
    }
  }

  if (Array.isArray(body.extraMediaUrls)) {
    const cleaned: string[] = body.extraMediaUrls
      .filter((u: unknown): u is string => typeof u === "string")
      .map((u: string) => u.trim())
      .filter((u: string) => u.length > 0)
      .slice(0, MAX_EXTRA);
    const oldExtras = submission.extraMediaUrls;
    if (cleaned.some((u) => !oldExtras.includes(u) && u !== submission.mediaUrl && mediaOf(u)?.type !== "image")) {
      return NextResponse.json({ error: "Буруу нэмэлт media URL" }, { status: 400 });
    }
    // Videos can't have extra photos
    const finalExtras = (data.mediaType ?? submission.mediaType) === "VIDEO" ? [] : cleaned;
    if (
      finalExtras.length !== oldExtras.length ||
      finalExtras.some((u, i) => u !== oldExtras[i])
    ) {
      data.extraMediaUrls = finalExtras;
      mediaChanged = true;
    }
  }

  if (body.caption === null || typeof body.caption === "string") {
    data.caption = body.caption?.trim().slice(0, 500) || null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ submission });
  }
  const had = [submission.mediaUrl, ...submission.extraMediaUrls];
  const added = [data.mediaUrl ?? "", ...(data.extraMediaUrls ?? [])].filter((u) => u && !had.includes(u));
  if (!(await areFreshUploads(added))) {
    return NextResponse.json({ error: "Энэ зургийг өмнө нь ашигласан байна. Шинэ зураг аваарай" }, { status: 400 });
  }
  const before = await listSubmissionMedia({ id: submissionId });

  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Re-check under the lock: a vote may have settled it since the read above.
      const locked = await lockSubmission(tx, submissionId);
      if (!locked || locked.vetoStatus !== "PENDING") throw new SubmissionLocked();

      // If media changed, reset votes — voters need to re-evaluate the new content
      if (mediaChanged) await tx.vetoVote.deleteMany({ where: { submissionId } });

      return tx.questSubmission.update({
        where: { id: submissionId },
        data: mediaChanged
          ? {
              ...data,
              approveCount: 0,
              rejectCount: 0,
              vetoDeadline: new Date(Date.now() + (locked.quest.pairId ? PAIR_VOTE_WINDOW_MS : VOTE_WINDOW_MS)),
              revision: { increment: 1 },
            }
          : data,
      });
    });
    if (mediaChanged) keepAlive(deleteMedia(before));
    return NextResponse.json({ submission: updated, mediaChanged });
  } catch (e) {
    if (e instanceof SubmissionLocked) {
      return NextResponse.json({ error: "Санал хураалт дөнгөж сая дууслаа" }, { status: 409 });
    }
    throw e;
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId } = await params;

  const submission = await prisma.questSubmission.findUnique({
    where: { id: submissionId },
    select: { userId: true, vetoStatus: true, quest: { select: { id: true, title: true, lobbyId: true } } },
  });
  if (!submission) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  const { userId: owner, quest } = submission;
  if (owner !== user.id) {
    if (!(await teaches(user.id, quest.lobbyId))) return NextResponse.json({ error: "Эрх байхгүй" }, { status: 403 });
    await deleteSubmission(submissionId);
    createNotification({
      userId: owner,
      type: "submission_removed",
      title: "Зургийг чинь багш устгалаа",
      body: `"${quest.title}" quest-ийн зураг. Quest дуусаагүй бол өөр зураг илгээж болно`,
      metadata: { questId: quest.id },
    }).catch(() => {});
    return NextResponse.json({ success: true });
  }
  if (submission.vetoStatus !== "PENDING") {
    return NextResponse.json(
      { error: "Санал хураалт дууссан тул устгах боломжгүй" },
      { status: 409 }
    );
  }

  const media = await listSubmissionMedia({ id: submissionId });
  try {
    await prisma.$transaction(async (tx) => {
      const locked = await lockSubmission(tx, submissionId);
      if (!locked || locked.vetoStatus !== "PENDING") throw new SubmissionLocked();
      // VetoVote cascades. AlbumPhoto FK has no cascade so wipe it first.
      await tx.albumPhoto.deleteMany({ where: { submissionId } });
      await tx.questSubmission.delete({ where: { id: submissionId } });
    });
  } catch (e) {
    if (e instanceof SubmissionLocked) {
      return NextResponse.json({ error: "Санал хураалт дөнгөж сая дууслаа" }, { status: 409 });
    }
    throw e;
  }

  keepAlive(deleteMedia(media));
  return NextResponse.json({ success: true });
}
