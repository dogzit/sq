import { NextResponse } from "next/server";
import { z } from "zod";
import { findConsent } from "@/lib/consent";
import { prisma } from "@/lib/db";
import { LEGAL_VERSION, RELATIONS } from "@/lib/legal";
import { createNotification } from "@/lib/notifications";
import { rateLimitByIp } from "@/lib/rate-limit";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("view"), token: z.string() }),
  z.object({
    action: z.literal("grant"),
    token: z.string(),
    name: z.string().trim().min(2, "Нэрээ бичнэ үү").max(80),
    relation: z.enum(RELATIONS, { error: "Хүүхдийн хэн болохоо сонгоно уу" }),
    adult: z.literal(true, { error: "Хууль ёсны төлөөлөгч гэдгээ баталгаажуулна уу" }),
  }),
  z.object({ action: z.literal("refuse"), token: z.string() }),
]);

/** The parent has no account. The private token from the email is what proves who they are. */
export async function POST(request: Request) {
  const { success } = await rateLimitByIp(request, "consent", { maxRequests: 60, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Буруу хүсэлт" }, { status: 400 });

  const consent = await findConsent(parsed.data.token);
  if (!consent) return NextResponse.json({ error: "Холбоос хүчингүй байна. Хамгийн сүүлд ирсэн захидлыг нээнэ үү." }, { status: 404 });

  const { user } = consent;
  let status = consent.status;
  if (parsed.data.action === "grant" && status !== "GRANTED") {
    const { name, relation } = parsed.data;
    status = "GRANTED";
    await prisma.guardianConsent.update({
      where: { id: consent.id },
      data: { status, guardianName: name, relation, termsVersion: LEGAL_VERSION, decidedAt: new Date() },
    });
    createNotification({
      userId: user.id,
      type: "guardian_granted",
      title: "Эцэг эх чинь зөвшөөрлөө",
      body: "Одоо бүх зүйл нээлттэй. Эхний quest-ээ сонгоорой.",
    }).catch(() => {});
  } else if (parsed.data.action === "refuse" && status !== "REFUSED") {
    status = "REFUSED";
    await prisma.guardianConsent.update({ where: { id: consent.id }, data: { status, decidedAt: new Date() } });
  }

  return NextResponse.json({
    status,
    child: { displayName: user.displayName, username: user.username, since: user.createdAt },
    decidedAt: parsed.data.action === "view" ? consent.decidedAt : new Date(),
  });
}
