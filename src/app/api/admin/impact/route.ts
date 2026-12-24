import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { doneQuests } from "@/lib/impact";
import { weeklyRows, toCsv } from "@/lib/impact-export";

/** Weekly totals as a spreadsheet file. No names, emails or photos. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const [done, pulses] = await Promise.all([
    doneQuests(),
    prisma.pulseCheck.groupBy({ by: ["week"], _avg: { connected: true, outsideDays: true, screenHours: true }, _count: { _all: true, screenHours: true } }),
  ]);

  return new NextResponse(toCsv(weeklyRows(done, pulses)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sidequest-impact.csv"',
      "Cache-Control": "no-store",
    },
  });
}
