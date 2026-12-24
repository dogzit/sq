import { NextResponse } from "next/server";
import { appBaseUrl } from "@/lib/app-url";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PLANS, isProduct } from "@/lib/plans";
import { canBuy } from "@/lib/plus";
import { createInvoice } from "@/lib/qpay";
import { rateLimit } from "@/lib/rate-limit";

/** Start a purchase: our own row first, then an invoice at QPay. The price always comes from the server. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const site = appBaseUrl();
  if (!canBuy(user) || !site) return NextResponse.json({ error: "Төлбөр хараахан нээгдээгүй байна" }, { status: 503 });
  if (!(await rateLimit(`pay:${user.id}`, { maxRequests: 6, windowMs: 10 * 60_000 })).success) {
    return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) ?? {};
  const product: unknown = body.product;
  if (!isProduct(product)) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });
  const lobbyId = product === "PARTY_PASS_30" ? body.lobbyId : null;
  const mine = async () => typeof lobbyId === "string" && (await prisma.lobbyMember.count({ where: { userId: user.id, lobbyId, lobby: { kind: "TEAM" } } })) > 0;
  if (product === "PARTY_PASS_30" && !(await mine())) {
    return NextResponse.json({ error: "Багаа сонгоно уу" }, { status: 400 });
  }

  const plan = PLANS[product];
  const payment = await prisma.payment.create({
    data: { product, amount: plan.price, userId: user.id, lobbyId },
    select: { id: true, amount: true },
  });
  try {
    const invoice = await createInvoice({
      paymentId: payment.id,
      // Our own id. QPay gets no name, email or phone number from us.
      userRef: user.id,
      description: `SIDEQUEST ${plan.name}, ${plan.days} хоног`,
      amount: plan.price,
      callbackUrl: `${site}/api/payments/callback?payment=${payment.id}`,
    });
    await prisma.payment.update({ where: { id: payment.id }, data: { invoiceId: invoice.invoiceId } });
    return NextResponse.json({ payment: { ...payment, qrImage: invoice.qrImage, banks: invoice.banks } }, { status: 201 });
  } catch (e) {
    console.error("[pay] invoice failed:", e instanceof Error ? e.message : e);
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "CANCELLED" } });
    return NextResponse.json({ error: "QPay хариу өгсөнгүй. Дахин оролдоно уу" }, { status: 502 });
  }
}
