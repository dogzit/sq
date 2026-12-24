import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import cloudinary from "@/lib/cloudinary";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  if (!(await rateLimit(`pfp:${user.id}`, { maxRequests: 10, windowMs: 10 * 60_000 })).success) {
    return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });
  }
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Файл олдсонгүй" }, { status: 400 });

  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Зөвхөн зураг оруулна уу" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Зураг 5MB-аас бага байх ёстой" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "sidequest/avatars",
        public_id: `pfp_${user.id}`,
        overwrite: true,
        // The old picture has the same name and must not stay in the copies around the world
        invalidate: true,
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "face" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (err, result) => {
        if (err || !result) return reject(err ?? new Error("Upload failed"));
        resolve(result as { secure_url: string });
      }
    );
    stream.end(buffer);
  }).catch((e) => {
    console.error("[pfp] upload failed:", e instanceof Error ? e.message : e);
    return null;
  });
  if (!result) return NextResponse.json({ error: "Зургийг хадгалж чадсангүй. Өөр зураг сонгоод үзээрэй" }, { status: 502 });

  await prisma.user.update({
    where: { id: user.id },
    data: { avatarUrl: result.secure_url },
  });

  return NextResponse.json({ avatarUrl: result.secure_url });
}
