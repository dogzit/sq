import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { teaches } from "@/lib/classroom";
import { TEACHER_ONLY } from "@/lib/classroom-rules";
import { prisma } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { classroomSchema } from "@/lib/validations";

/** A teacher asks the admins to look at the class again, with better words about how to check it. */
export async function PUT(request: Request, { params }: { params: Promise<{ lobbyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await params;
  if (!(await teaches(user.id, lobbyId))) return NextResponse.json({ error: TEACHER_ONLY }, { status: 403 });
  const parsed = classroomSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  if (!(await rateLimit(`class-request:${lobbyId}`, { maxRequests: 5, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өнөөдөр олон удаа илгээсэн байна. Маргааш дахин оролдоно уу" }, { status: 429 });
  }

  const { school, note } = parsed.data;
  const { count } = await prisma.lobby.updateMany({ where: { id: lobbyId, approvedAt: null }, data: { school, checkNote: note } });
  if (count === 0) return NextResponse.json({ error: "Энэ анги аль хэдийн баталгаажсан" }, { status: 409 });

  const lobby = await prisma.lobby.findUniqueOrThrow({ where: { id: lobbyId }, select: { name: true } });
  notifyAdmins({ type: "class_request", title: "🏫 Анги батлуулах хүсэлт", body: `${lobby.name}, ${school}`, metadata: { lobbyId }, excludeUserId: user.id }).catch(() => {});
  return NextResponse.json({ ok: true });
}
