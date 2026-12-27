import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

const DAY = 24 * 60 * 60 * 1000;
/** Gmail stops at 500 a day. Sign-up codes and letters to parents need the rest of it: whoever gets none of those cannot come in at all. */
const NOTICES_PER_DAY = 60;
const NOTICES_PER_PERSON = 3;

/**
 * Who may get an email about something that is also shown in the app. People with push already know,
 * and nobody gets more than a few a day. Returns user id -> address.
 */
export async function noticeAddresses(userIds: string[]): Promise<Map<string, string>> {
  const users = await prisma.user.findMany({
    where: { id: { in: userIds }, emailVerified: true, email: { not: "" }, pushSubscriptions: { none: {} } },
    select: { id: true, email: true },
  });
  const allowed = new Map<string, string>();
  for (const u of users) {
    if (!(await rateLimit(`mail:${u.id}`, { maxRequests: NOTICES_PER_PERSON, windowMs: DAY })).success) continue;
    if (!(await rateLimit("mail:all-notices", { maxRequests: NOTICES_PER_DAY, windowMs: DAY })).success) {
      console.warn("[email] daily notice budget is used up");
      break;
    }
    allowed.set(u.id, u.email);
  }
  return allowed;
}
