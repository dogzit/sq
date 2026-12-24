import { prisma } from "@/lib/db";
import { settlePayment } from "@/lib/plus";
import { rateLimit } from "@/lib/rate-limit";

/**
 * QPay calls this after a payment. Nothing in the call is trusted: the id only says which
 * payment to look up, and settlePayment asks QPay whether it is really paid.
 */
async function handle(request: Request) {
  const id = new URL(request.url).searchParams.get("payment");
  if (!id) return new Response("Missing payment", { status: 400 });
  try {
    const payment = await prisma.payment.findUnique({ where: { id }, select: { status: true } });
    if (!payment) return new Response("Not found", { status: 404 });
    if (payment.status === "PAID") return new Response("SUCCESS");
    // Counted per order, not per IP: all of QPay's calls come from a few addresses
    if (!(await rateLimit(`pay-callback:${id}`, { maxRequests: 20, windowMs: 60_000 })).success) return new Response("Too many requests", { status: 429 });
    await settlePayment(id);
    return new Response("SUCCESS");
  } catch (e) {
    console.error("[pay] callback failed:", e instanceof Error ? e.message : e);
    return new Response("Try again", { status: 502 });
  }
}

export { handle as GET, handle as POST };
