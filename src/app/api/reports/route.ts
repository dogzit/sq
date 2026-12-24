import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { findSubject } from "@/lib/reports";
import { reportSchema } from "@/lib/validations";

/** Tell the admins about a person, a message, a comment or a photo. The reported person is never told. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { kind, reason, note } = parsed.data;
  const subjectId = kind === "USER" ? null : parsed.data.subjectId!;

  const subject = await findSubject(user, kind, subjectId ?? parsed.data.userId!);
  if (!subject) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  if (subject.targetId === user.id) return NextResponse.json({ error: "Өөрийгөө мэдээлэх боломжгүй" }, { status: 400 });

  // The same thing twice is one case
  const open = await prisma.report.findFirst({
    where: { reporterId: user.id, targetId: subject.targetId, kind, subjectId, status: "OPEN" },
    select: { id: true },
  });
  if (open) return NextResponse.json({ ok: true, targetId: subject.targetId });

  if (!(await rateLimit(`report:${user.id}`, { maxRequests: 20, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өнөөдөр олон мэдээлэл илгээсэн байна. Аюултай бол 108 руу залгаарай." }, { status: 429 });
  }
  await prisma.report.create({
    data: { kind, subjectId, reason, note: note || null, snapshot: subject.snapshot?.slice(0, 1000), reporterId: user.id, targetId: subject.targetId },
  });
  notifyAdmins({ type: "report_new", title: "Шинэ гомдол ирлээ", body: "Нэг тоглогч тусламж хүсэж байна. Аль болох хурдан үзээрэй." }).catch(() => {});
  return NextResponse.json({ ok: true, targetId: subject.targetId }, { status: 201 });
}
