import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { certificateSeasons, makeCertificate } from "@/lib/certificate";
import { CERT_FROM, CERT_NAME } from "@/lib/certificate-rules";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  season: z.number().int().positive(),
  name: z
    .string({ error: "Нэрээ бичнэ үү" })
    .transform((s) => s.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(2, "Нэрээ бичнэ үү").max(CERT_NAME, "Нэр хэт урт байна").regex(/^[\p{L}\p{M}\d .,'’()-]+$/u, "Нэрэнд зөвхөн үсэг, зураас, цэг бичнэ үү")),
});

/** My own seasons that are worth a certificate */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  return NextResponse.json(await certificateSeasons(user.id));
}

/** Make one with this name */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Буруу хүсэлт" }, { status: 400 });
  if (!(await rateLimit(`certificate:${user.id}`, { maxRequests: 20, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өнөөдөр олон гэрчилгээ гаргасан байна. Маргааш дахин оролдоорой." }, { status: 429 });
  }
  const certificate = await makeCertificate(user.id, parsed.data.season, parsed.data.name);
  if (!certificate) return NextResponse.json({ error: `Гэрчилгээ авахад нэг улиралд ${CERT_FROM} батлагдсан quest хэрэгтэй` }, { status: 409 });
  return NextResponse.json({ certificate });
}
