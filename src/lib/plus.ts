import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { createNotification } from "@/lib/notifications";
import { keepAlive } from "@/lib/keep-alive";
import { PLANS, type Product } from "@/lib/plans";
import { isInvoicePaid, qpayReady } from "@/lib/qpay";

/** Until the QPay keys are set nobody can pay, so the extras are open to everyone. */
export const paymentsOn = qpayReady;

export function isActive(until: Date | null | undefined, now = new Date()): boolean {
  return !paymentsOn() || (!!until && until > now);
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
