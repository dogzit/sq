import { NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Cloudinary keeps only what these leave: a smaller copy without hidden data such as the place it was taken.
 * A phone video of 40 MB becomes about 3 MB that plays on every phone. Above 40 MB Cloudinary refuses to do it.
 */
const KEEP = {
  image: "c_limit,fl_force_strip,h_2000,w_2000",
  video: "c_limit,h_1280,w_1280/du_60/ac_aac,br_1500k,f_mp4,fl_force_strip,fps_-30,vc_h264",
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { success } = await rateLimit(`cloudinary-sign:${user.id}`, { maxRequests: 60, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const resourceType = (await request.json().catch(() => null))?.resourceType === "video" ? "video" : "image";
  // The only folder the browser uploads to. Never sign one that the caller picks.
  const folder = "sidequest/submissions";

  const timestamp = Math.round(Date.now() / 1000);
  const transformation = KEEP[resourceType];

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder, transformation },
    process.env.CLOUDINARY_API_SECRET as string
  );

  return NextResponse.json({
    signature,
    timestamp,
    folder,
    transformation,
    resourceType,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  });
}
