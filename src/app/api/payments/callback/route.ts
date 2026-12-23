import { settlePayment } from "@/lib/plus";
import { rateLimitByIp } from "@/lib/rate-limit";

/**
 * QPay calls this after a payment. Nothing in the call is trusted: the id only says which
 * payment to look up, and settlePayment asks QPay whether it is really paid.
 */
async function handle(request: Request) {
  if (!rateLimitByIp(request, "pay-callback", { maxRequests: 60, windowMs: 60_000 }).success) return new Response("Too many requests", { status: 429 });
  const id = new URL(request.url).searchParams.get("payment");
  if (!id) return new Response("Missing payment", { status: 400 });
  try {
    const status = await settlePayment(id);
    return status ? new Response("SUCCESS") : new Response("Not found", { status: 404 });
  } catch (e) {
    console.error("[pay] callback failed:", e instanceof Error ? e.message : e);
    return new Response("Try again", { status: 502 });
  }
}

export { handle as GET, handle as POST };
