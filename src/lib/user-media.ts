import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import cloudinary from "@/lib/cloudinary";
import { isOurCloudinaryUrl } from "@/lib/media-url";

type Media = { publicId: string; type: "image" | "video" };

/** Public id of a file inside our own upload folder, or null for anything else. */
export function mediaOf(url: string): Media | null {
  if (!isOurCloudinaryUrl(url)) return null;
  const match = new URL(url).pathname.match(/^\/[^/]+\/(image|video)\/upload\/(?:v\d+\/)?(sidequest\/[\w/-]+)\.\w+$/);
  return match ? { type: match[1] as Media["type"], publicId: match[2] } : null;
}

/** The files behind some links, each one once. */
export function mediaIn(urls: (string | null | undefined)[]): Media[] {
  const found = urls.map((u) => (u ? mediaOf(u) : null)).filter((m): m is Media => m !== null);
  return [...new Map(found.map((m) => [m.publicId, m])).values()];
}

const FILES = { mediaUrl: true, extraMediaUrls: true } as const;
const linksOf = (rows: { mediaUrl: string; extraMediaUrls: string[] }[]) => rows.flatMap((r) => [r.mediaUrl, ...r.extraMediaUrls]);

/** Files of the submissions that match. Ask before the rows are deleted. */
export async function listSubmissionMedia(where: Prisma.QuestSubmissionWhereInput): Promise<Media[]> {
  return mediaIn(linksOf(await prisma.questSubmission.findMany({ where, select: FILES })));
}

/** Every file a user put on Cloudinary: quest photos and videos, and the avatar. */
export async function listUserMedia(userId: string): Promise<Media[]> {
  const [submissions, past, user] = await Promise.all([
    prisma.questSubmission.findMany({ where: { userId }, select: FILES }),
    prisma.pastQuest.findMany({ where: { userId }, select: FILES }),
    prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } }),
  ]);
  return mediaIn([...linksOf(submissions), ...linksOf(past), user?.avatarUrl]);
}

/** Does a submission, a quest of an old season or an avatar show this file? */
async function isShown(publicId: string): Promise<boolean> {
  const [{ used }] = await prisma.$queryRaw<[{ used: boolean }]>`
    SELECT EXISTS (
      SELECT 1 FROM "QuestSubmission"
      WHERE position(${publicId} in "mediaUrl") > 0 OR position(${publicId} in array_to_string("extraMediaUrls", ' ')) > 0
    ) OR EXISTS (
      SELECT 1 FROM "PastQuest"
      WHERE position(${publicId} in "mediaUrl") > 0 OR position(${publicId} in array_to_string("extraMediaUrls", ' ')) > 0
    ) OR EXISTS (
      SELECT 1 FROM "User" WHERE position(${publicId} in "avatarUrl") > 0
    ) AS used`;
  return used;
}

/**
 * True when every link is a file of our upload folder that nothing shows yet.
 * Otherwise a photo of somebody else, or an old one, could be sent as today's.
 */
export async function areFreshUploads(urls: string[]): Promise<boolean> {
  for (const url of urls) {
    const media = mediaOf(url);
    if (!media?.publicId.startsWith("sidequest/submissions/") || (await isShown(media.publicId))) return false;
  }
  return true;
}

/**
 * Remove files after the thing that showed them is gone. A file that something else still shows is kept,
 * and so is one that an open report names: the admin has to see it first.
 */
export async function deleteMedia(media: Media[]): Promise<void> {
  for (const { publicId, type } of media) {
    if (await isShown(publicId)) continue;
    if (await prisma.report.count({ where: { status: "OPEN", snapshot: { contains: publicId } } })) continue;
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: type, invalidate: true });
    } catch (e) {
      console.error("Could not delete a media file", e);
    }
  }
}

const DAY = 24 * 60 * 60 * 1000;
/** Files deleted in one night */
const SWEEP_LIMIT = 100;

/**
 * Once a day: remove files that nothing shows. They come from photos that were uploaded but never sent,
 * and from deletions that failed. Returns how many were removed.
 */
export async function sweepMedia(now = new Date()): Promise<number> {
  // Every copy of this app shares one Cloudinary cloud. Seen from an empty test database, all live photos look unused.
  // LIVE_SITE is a secret of the live Worker, so that a Worker on a computer does not have it.
  if (process.env.VERCEL_ENV !== "production" && process.env.LIVE_SITE !== "1") return 0;

  const [submissions, past, users, reports] = await Promise.all([
    prisma.questSubmission.findMany({ select: FILES }),
    prisma.pastQuest.findMany({ select: FILES }),
    prisma.user.findMany({ where: { avatarUrl: { not: null } }, select: { avatarUrl: true } }),
    prisma.report.findMany({ where: { status: "OPEN", snapshot: { contains: "sidequest/" } }, select: { snapshot: true } }),
  ]);
  const shown = [...linksOf(submissions), ...linksOf(past), ...users.map((u) => u.avatarUrl), ...reports.map((r) => r.snapshot)].join("\n");

  let total = 0;
  const unused: Media[] = [];
  for (const type of ["image", "video"] as const) {
    let next: string | undefined;
    do {
      const page: { resources: { public_id: string; created_at: string }[]; next_cursor?: string } = await cloudinary.api.resources({
        type: "upload", resource_type: type, prefix: "sidequest/", max_results: 500, ...(next && { next_cursor: next }),
      });
      for (const file of page.resources) {
        total++;
        // A file of the last day may belong to a photo that is being sent right now
        if (now.getTime() - Date.parse(file.created_at) > DAY && !shown.includes(file.public_id)) unused.push({ publicId: file.public_id, type });
      }
      next = page.next_cursor;
    } while (next);
  }

  // Many unused files at once look like a wrong database, not like forgotten uploads. A person has to look first.
  if (!shown || (unused.length > 50 && unused.length > total * 0.3)) {
    console.error(`Media sweep stopped: ${unused.length} of ${total} files look unused`);
    return 0;
  }
  const batch = unused.slice(0, SWEEP_LIMIT);
  await deleteMedia(batch);
  return batch.length;
}
