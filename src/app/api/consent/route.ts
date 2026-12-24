import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteOwnAccount } from "@/lib/admin-delete";
import { findConsent } from "@/lib/consent";
import { prisma } from "@/lib/db";
import { openFamily } from "@/lib/family";
import { LEGAL_VERSION, RELATIONS } from "@/lib/legal";
import { joinWaiting } from "@/lib/lobbies";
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
  z.object({ action: z.literal("delete"), token: z.string() }),
  z.object({ action: z.literal("family"), token: z.string() }),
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
  if (parsed.data.action === "delete") {
    // Only after an answer: a letter that went to a wrong address must not be able to do this at once
    if (status === "PENDING") return NextResponse.json({ error: "Эхлээд зөвшөөрөх эсэхээ сонгоно уу" }, { status: 409 });
    if (!(await deleteOwnAccount(user.id))) return NextResponse.json({ error: "Энэ бүртгэлийг эндээс устгах боломжгүй" }, { status: 409 });
    return NextResponse.json({ deleted: true });
  }
  if (parsed.data.action === "family") {
    if (status !== "GRANTED") return NextResponse.json({ error: "Эхлээд зөвшөөрнө үү" }, { status: 409 });
    return NextResponse.json({ code: (await openFamily(user.id, consent.relation)).code });
  }
  if (parsed.data.action === "grant" && status !== "GRANTED") {
    const { name, relation } = parsed.data;
    status = "GRANTED";
    await prisma.guardianConsent.update({
      where: { id: consent.id },
      data: { status, guardianName: name, relation, termsVersion: LEGAL_VERSION, decidedAt: new Date() },
    });
    const team = await joinWaiting(user.id);
    createNotification({
      userId: user.id,
      type: "guardian_granted",
      title: "Эцэг эх чинь зөвшөөрлөө",
      body: team ? `Чи "${team.name}" багт нэгдлээ. Эхний quest-ээ сонгоорой.` : "Одоо бүх зүйл нээлттэй. Эхний quest-ээ сонгоорой.",
      ...(team && { metadata: { lobbyId: team.id } }),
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
