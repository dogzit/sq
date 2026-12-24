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

/** Every file a user put on Cloudinary: quest photos and videos, and the avatar. */
export async function listUserMedia(userId: string): Promise<Media[]> {
  const [submissions, past, user] = await Promise.all([
    prisma.questSubmission.findMany({ where: { userId }, select: { mediaUrl: true, extraMediaUrls: true } }),
    prisma.pastQuest.findMany({ where: { userId }, select: { mediaUrl: true, extraMediaUrls: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } }),
  ]);
  const urls = [...submissions, ...past].flatMap((s) => [s.mediaUrl, ...s.extraMediaUrls]);
  if (user?.avatarUrl) urls.push(user.avatarUrl);
  const found = urls.map(mediaOf).filter((m): m is Media => m !== null);
  return [...new Map(found.map((m) => [m.publicId, m])).values()];
}

/** Remove files after their owner is gone. A file that someone else still shows is kept. */
export async function deleteMedia(media: Media[]): Promise<void> {
  for (const { publicId, type } of media) {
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
    if (used) continue;
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: type, invalidate: true });
    } catch (e) {
      console.error("Could not delete a media file", e);
    }
  }
}
