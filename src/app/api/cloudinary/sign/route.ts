import { NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { success } = await rateLimit(`cloudinary-sign:${user.id}`, { maxRequests: 60, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const { resourceType = "auto", shrink = false } = await request.json().catch(() => ({}));
  // The only folder the browser uploads to. Never sign one that the caller picks.
  const folder = "sidequest/submissions";

  const timestamp = Math.round(Date.now() / 1000);
  // Cloudinary then keeps only the smaller copy, without hidden data such as the place it was taken.
  // The page asks for it, because an older page that is still open would send a different signature.
  const transformation = shrink === true && resourceType === "image" ? "c_limit,h_2000,w_2000" : undefined;
  const paramsToSign: Record<string, string | number> = { timestamp, folder, ...(transformation && { transformation }) };

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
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
