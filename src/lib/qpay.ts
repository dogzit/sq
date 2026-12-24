/**
 * QPay Merchant V2 (https://developer.qpay.mn). Used only when the merchant keys are set.
 * Written from the public documentation; it has not run against a real merchant account yet.
 * After adding the keys, buy something as an admin first (src/lib/plus.ts, canBuy).
 */
const TIMEOUT_MS = 10_000;

export function qpayReady(): boolean {
  return !!(process.env.QPAY_USERNAME && process.env.QPAY_PASSWORD && process.env.QPAY_INVOICE_CODE);
}

const base = () => (process.env.QPAY_BASE_URL || "https://merchant.qpay.mn").replace(/\/+$/, "");

let token: { value: string; expiresAt: number } | null = null;

/** `expires_in` is documented as a Unix time in seconds. A small number is read as a duration. */
export function tokenExpiry(expiresIn: unknown, now = Date.now()): number {
  const n = Number(expiresIn);
  if (!Number.isFinite(n) || n <= 0) return now + 5 * 60_000;
  return n > 1_000_000_000 ? n * 1000 : now + n * 1000;
}

async function getToken(fresh = false): Promise<string> {
  if (!fresh && token && token.expiresAt > Date.now() + 60_000) return token.value;
  const basic = Buffer.from(`${process.env.QPAY_USERNAME}:${process.env.QPAY_PASSWORD}`).toString("base64");
  const res = await fetch(`${base()}/v2/auth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) throw new Error(`QPay sign-in failed: HTTP ${res.status}`);
  token = { value: data.access_token, expiresAt: tokenExpiry(data.expires_in) };
  return token.value;
}

async function call(path: string, body: unknown) {
  const send = async (fresh: boolean) =>
    fetch(`${base()}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await getToken(fresh)}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  let res = await send(false);
  // QPay may revoke a token early. Ask for a new one once.
  if (res.status === 401 || res.status === 403) res = await send(true);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(`QPay ${path} failed: HTTP ${res.status}`);
  return data;
}

export interface Invoice {
  invoiceId: string;
  /** PNG, base64 without the data: prefix */
  qrImage: string;
  /** One link per bank app */
  banks: { name: string; logo: string; link: string }[];
}

export async function createInvoice(p: { paymentId: string; userRef: string; description: string; amount: number; callbackUrl: string }): Promise<Invoice> {
  const data = await call("/v2/invoice", {
    invoice_code: process.env.QPAY_INVOICE_CODE,
    sender_invoice_no: p.paymentId,
    invoice_receiver_code: p.userRef,
    invoice_description: p.description,
    amount: p.amount,
    callback_url: p.callbackUrl,
  });
  if (!data.invoice_id || !data.qr_image) throw new Error("QPay returned no invoice");
  const urls: { name?: string; description?: string; logo?: string; link?: string }[] = Array.isArray(data.urls) ? data.urls : [];
  return {
    invoiceId: String(data.invoice_id),
    qrImage: String(data.qr_image),
    banks: urls.filter((u) => u.link).map((u) => ({ name: u.description || u.name || "Банк", logo: u.logo || "", link: u.link! })),
  };
}

/** True when the paid rows of an answer from payment/check cover the price. */
export function coversAmount(answer: { rows?: { payment_status?: string; payment_amount?: number | string }[] } | null, amount: number): boolean {
  const paid = (answer?.rows ?? [])
    .filter((r) => r.payment_status === "PAID")
    .reduce((sum, r) => sum + (Number(r.payment_amount) || 0), 0);
  return paid >= amount;
}

/** Ask QPay itself. The callback alone proves nothing, because anybody can call it. */
export async function isInvoicePaid(invoiceId: string, amount: number): Promise<boolean> {
  const data = await call("/v2/payment/check", {
    object_type: "INVOICE",
    object_id: invoiceId,
    offset: { page_number: 1, page_limit: 100 },
  });
  return coversAmount(data, amount);
}
