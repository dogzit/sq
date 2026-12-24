import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { settlePayment } from "@/lib/plus";
import { rateLimit } from "@/lib/rate-limit";

/** The buyer's screen asks here whether the money has arrived. */
export async function GET(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { paymentId } = await params;
  const mine = await prisma.payment.findFirst({ where: { id: paymentId, userId: user.id }, select: { status: true } });
  if (!mine) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  if (mine.status !== "PENDING" || !(await rateLimit(`pay-check:${user.id}`, { maxRequests: 10, windowMs: 60_000 })).success) {
    return NextResponse.json({ status: mine.status });
  }
  try {
    return NextResponse.json({ status: await settlePayment(paymentId) });
  } catch (e) {
    console.error("[pay] check failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "PENDING" });
  }
}
