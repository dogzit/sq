import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { keepAlive } from "@/lib/keep-alive";
import { deleteSubmission } from "@/lib/submissions";
import { deleteMedia, mediaIn } from "@/lib/user-media";

const person = { select: { id: true, username: true, displayName: true, avatarUrl: true } };

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const open = new URL(request.url).searchParams.get("status") !== "DONE";
  const reports = await prisma.report.findMany({
    where: open ? { status: "OPEN" } : { status: { not: "OPEN" } },
    // Oldest first while it waits, newest first in the archive
    orderBy: open ? { createdAt: "asc" } : { resolvedAt: "desc" },
    take: 50,
    include: { reporter: person, target: { select: { ...person.select, suspendedAt: true, isAdmin: true, _count: { select: { receivedReports: true } } } } },
  });
  return NextResponse.json({ reports });
}

const schema = z.object({ id: z.string().min(1), action: z.enum(["DISMISS", "REMOVE", "SUSPEND", "RESTORE"]) });

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });
  const { id, action } = parsed.data;
  const report = await prisma.report.findUnique({ where: { id }, include: { target: { select: { isAdmin: true } } } });
  if (!report) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });

  if (action === "RESTORE") {
    await prisma.user.update({ where: { id: report.targetId }, data: { suspendedAt: null } });
    return NextResponse.json({ ok: true });
  }
  if (action === "SUSPEND") {
    if (report.target.isAdmin) return NextResponse.json({ error: "Админыг эндээс хаах боломжгүй" }, { status: 400 });
    await prisma.user.update({ where: { id: report.targetId }, data: { suspendedAt: new Date() } });
  }
  if (action === "REMOVE" && report.subjectId) {
    // It may be gone already. The case closes either way.
    if (report.kind === "MESSAGE") await prisma.lobbyMessage.deleteMany({ where: { id: report.subjectId } });
    if (report.kind === "COMMENT") await prisma.submissionComment.deleteMany({ where: { id: report.subjectId } });
    if (report.kind === "SUBMISSION") await deleteSubmission(report.subjectId);
  }
  await prisma.report.update({
    where: { id },
    data: { status: action === "DISMISS" ? "DISMISSED" : "ACTED", resolvedAt: new Date(), resolvedById: user.id },
  });
  // The photo waited here as evidence. If its owner took it down meanwhile, it goes now.
  keepAlive(deleteMedia(mediaIn(report.snapshot?.split(/\s+/) ?? [])));
  return NextResponse.json({ ok: true });
}
