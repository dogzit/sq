import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { mongoliaWeekKey } from "@/lib/mongolia-time";

const answer = z.object({
  connected: z.number().int().min(1).max(5),
  outsideDays: z.number().int().min(0).max(7),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const week = mongoliaWeekKey();
  const history = await prisma.pulseCheck.findMany({
    where: { userId: user.id },
    select: { week: true, connected: true, outsideDays: true },
    orderBy: { week: "desc" },
    take: 12,
  });
  return NextResponse.json({ week, answered: history[0]?.week === week, history });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const parsed = answer.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Хариулт буруу байна" }, { status: 400 });
  const week = mongoliaWeekKey();
  await prisma.pulseCheck.upsert({
    where: { userId_week: { userId: user.id, week } },
    create: { userId: user.id, week, ...parsed.data },
    update: parsed.data,
  });
  return NextResponse.json({ success: true });
}
