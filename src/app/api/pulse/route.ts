import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { LATER_DAYS } from "@/lib/impact";
import { mongoliaWeekKey } from "@/lib/mongolia-time";

/** Two questions every week, and the hours of the phone every four weeks. The hours are a request of their own: looking them up takes a moment. */
const answer = z.union([
  z.object({ connected: z.number().int().min(1).max(5), outsideDays: z.number().int().min(0).max(7) }),
  z.object({ screenHours: z.number().int().min(1).max(8) }),
]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const week = mongoliaWeekKey();
  const [history, screen] = await Promise.all([
    prisma.pulseCheck.findMany({
      where: { userId: user.id },
      select: { week: true, connected: true, outsideDays: true, screenHours: true },
      orderBy: { week: "desc" },
      take: 12,
    }),
    prisma.pulseCheck.findFirst({ where: { userId: user.id, screenHours: { not: null } }, select: { week: true, screenHours: true }, orderBy: { week: "desc" } }),
  ]);
  return NextResponse.json({
    week,
    answered: history[0]?.week === week,
    askScreen: !screen || Date.parse(week) - Date.parse(screen.week) >= LATER_DAYS * 24 * 3600 * 1000,
    /** What the phone said the last time, for a comparison that only this person sees */
    lastScreen: screen?.screenHours ?? null,
    history,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const parsed = answer.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Хариулт буруу байна" }, { status: 400 });
  const week = mongoliaWeekKey();
  if ("screenHours" in parsed.data) {
    const { count } = await prisma.pulseCheck.updateMany({ where: { userId: user.id, week }, data: parsed.data });
    if (count === 0) return NextResponse.json({ error: "Эхлээд энэ долоо хоногийн хоёр асуултад хариулаарай" }, { status: 409 });
    return NextResponse.json({ success: true });
  }
  await prisma.pulseCheck.upsert({
    where: { userId_week: { userId: user.id, week } },
    create: { userId: user.id, week, ...parsed.data },
    update: parsed.data,
  });
  return NextResponse.json({ success: true });
}
