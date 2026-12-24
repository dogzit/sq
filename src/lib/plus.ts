import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { createNotification } from "@/lib/notifications";
import { keepAlive } from "@/lib/keep-alive";
import { PLANS, type Product } from "@/lib/plans";
import { isInvoicePaid, qpayReady } from "@/lib/qpay";
import { mongoliaDateKey } from "@/lib/mongolia-time";

/**
 * The day selling begins, from PAYMENTS_FROM="YYYY-MM-DD" (midnight in Mongolia). Null = not decided.
 * It is separate from the QPay keys, so adding the keys never takes the free extras away by surprise.
 */
export function paymentsFrom(): Date | null {
  const day = process.env.PAYMENTS_FROM?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const at = new Date(`${day}T00:00:00+08:00`);
  return isNaN(at.getTime()) ? null : at;
}

/** Until selling begins nobody has to pay, so the extras are open to everyone. */
export function paymentsOn(now = new Date()): boolean {
  const from = paymentsFrom();
  return qpayReady() && !!from && now >= from;
}

/** Admins can buy as soon as the keys are set, to try QPay with real money before anybody else. */
export const canBuy = (user: { isAdmin: boolean }) => paymentsOn() || (qpayReady() && user.isAdmin);

export function isActive(until: Date | null | undefined, now = new Date()): boolean {
  return !paymentsOn(now) || (!!until && until > now);
}

const NOTICE_DAYS = 14;

/** Tell everybody once, up to two weeks ahead, when the free time ends. The daily job calls this. */
export async function announcePaymentsStart(now = new Date()): Promise<number> {
  const from = paymentsFrom();
  if (!qpayReady() || !from || now >= from || from.getTime() - now.getTime() > NOTICE_DAYS * 86_400_000) return 0;
  const users = await prisma.user.findMany({
    where: { notifications: { none: { type: "plus_start" } } },
    select: { id: true },
  });
  if (users.length === 0) return 0;
  const [, month, day] = mongoliaDateKey(from).split("-").map(Number);
  const { count } = await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      type: "plus_start",
      title: "Plus удахгүй төлбөртэй болно",
      body: `${month}-р сарын ${day}-ныг хүртэл бүгд үнэгүй. Түүнээс хойш хүсвэл л авна, өөрөө мөнгө татахгүй. Quest, босс, баг үнэгүй хэвээр.`,
    })),
  });
  return count;
}

/** Look again at recent orders whose callback never came. One slow answer does not stop the others. */
export async function settleRecent(userId?: string): Promise<void> {
  if (!qpayReady()) return;
  const open = await prisma.payment.findMany({
    where: { status: "PENDING", invoiceId: { not: null }, createdAt: { gt: new Date(Date.now() - 3 * 86_400_000) }, userId },
    orderBy: { createdAt: "desc" },
    take: userId ? 3 : 200,
    select: { id: true },
  });
  for (const p of open) await settlePayment(p.id).catch((e) => console.error("[pay] late check failed:", e instanceof Error ? e.message : e));
}

/** Add days to what is left. One atomic UPDATE, so two payments at once both count. */
export async function grant(tx: Tx, product: Product, target: { userId: string; lobbyId?: string | null }, days: number = PLANS[product].days) {
  if (product === "PLUS_30") {
    await tx.$executeRaw`
      UPDATE "User" SET "plusUntil" = GREATEST(COALESCE("plusUntil", now() AT TIME ZONE 'utc'), now() AT TIME ZONE 'utc') + ${days}::int * interval '1 day'
      WHERE "id" = ${target.userId}`;
  } else if (target.lobbyId) {
    await tx.$executeRaw`
      UPDATE "Lobby" SET "passUntil" = GREATEST(COALESCE("passUntil", now() AT TIME ZONE 'utc'), now() AT TIME ZONE 'utc') + ${days}::int * interval '1 day'
      WHERE "id" = ${target.lobbyId}`;
  }
}

/** Check a pending payment with QPay and hand over what was bought, exactly once. */
export async function settlePayment(paymentId: string): Promise<"PAID" | "PENDING" | null> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return null;
  if (payment.status === "PAID") return "PAID";
  if (!payment.invoiceId || !(await isInvoicePaid(payment.invoiceId, payment.amount))) return "PENDING";

  const first = await prisma.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: { not: "PAID" } },
      data: { status: "PAID", paidAt: new Date() },
    });
    if (count === 0) return false;
    await grant(tx, payment.product, payment);
    return true;
  });
  if (first) {
    keepAlive(
      createNotification({
        userId: payment.userId,
        type: "payment",
        title: `${PLANS[payment.product].name} идэвхжлээ`,
        body: `${PLANS[payment.product].days} хоног чинийх. Баярлалаа!`,
      }),
    );
  }
  return "PAID";
}
