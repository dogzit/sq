import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { alarm } from "@/lib/alarm";
import { addressForPeople } from "@/lib/app-url";
import { sendGuardianEmail } from "@/lib/email";
import { MAIL_FAILED, MAIL_FULL, isMailFull } from "@/lib/mail-problem";
import { rateLimit } from "@/lib/rate-limit";

const DAY = 24 * 60 * 60 * 1000;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type AskResult = "sent" | "too-many" | "answered" | "mail-failed" | "mail-full";

/** Email the parent a private link. Asking again replaces the link, and an answer closes the question. */
export async function askGuardian(user: { id: string; displayName: string; username: string }, email: string): Promise<AskResult> {
  const before = await prisma.guardianConsent.findUnique({ where: { userId: user.id }, select: { status: true } });
  // After a no, only the same parent can change the answer. Otherwise a child would just try another address.
  if (before && before.status !== "PENDING") return "answered";

  const perChild = await rateLimit(`guardian-ask:${user.id}`, { maxRequests: 4, windowMs: DAY });
  const perAddress = perChild.success && (await rateLimit(`guardian-mail:${email}`, { maxRequests: 6, windowMs: DAY }));
  if (!perAddress || !perAddress.success) return "too-many";

  const token = randomBytes(32).toString("base64url");
  await prisma.guardianConsent.upsert({
    where: { userId: user.id },
    update: { email, tokenHash: hashToken(token), sentAt: new Date() },
    create: { userId: user.id, email, tokenHash: hashToken(token) },
  });
  try {
    // The token sits behind the #, so browsers never send it to a server log
    await sendGuardianEmail({ to: email, childName: user.displayName, username: user.username, link: `${addressForPeople() ?? ""}/consent#${token}` });
    return "sent";
  } catch (e) {
    alarm("letter to a parent", e);
    return isMailFull(e) ? "mail-full" : "mail-failed";
  }
}

export const ASK_ERRORS: Record<Exclude<AskResult, "sent">, { error: string; status: number }> = {
  "too-many": { error: "Өнөөдөр олон удаа явуулсан байна. Маргааш дахин оролдоорой.", status: 429 },
  answered: { error: "Эцэг эх чинь аль хэдийн хариулсан байна.", status: 409 },
  "mail-failed": { error: MAIL_FAILED, status: 503 },
  "mail-full": { error: MAIL_FULL, status: 503 },
};

export function findConsent(token: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return Promise.resolve(null);
  return prisma.guardianConsent.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, displayName: true, username: true, createdAt: true } } },
  });
}
