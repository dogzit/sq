import { randomInt } from "node:crypto";
import { alarm } from "@/lib/alarm";
import { prisma } from "@/lib/db";
import { sendOtpEmail } from "@/lib/email";
import { keepAlive } from "@/lib/keep-alive";
import { CODE_MINUTES } from "@/lib/otp-rules";

export const OTP_TTL_MS = CODE_MINUTES * 60 * 1000;
/** Wrong entries allowed per code. */
export const OTP_MAX_ATTEMPTS = 5;
/** Codes one account can request per hour, whatever IP the requests come from. */
const MAX_CODES_PER_HOUR = 10;

export function generateOtp(): string {
  return randomInt(100_000, 1_000_000).toString();
}

export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/**
 * New accounts store lowercase emails; older ones may not, so the spelling the
 * user typed is tried as well.
 */
export function findUserByEmail(email: unknown) {
  if (typeof email !== "string") return Promise.resolve(null);
  return prisma.user.findFirst({
    where: { email: { in: [normalizeEmail(email), email.trim()] } },
  });
}

/** Replace the user's unused codes with a new one and email it. False when over the hourly limit. */
export async function issueUserOtp(user: { id: string; email: string }): Promise<boolean> {
  const recent = await prisma.otpCode.count({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= MAX_CODES_PER_HOUR) return false;

  const code = generateOtp();
  await prisma.$transaction([
    prisma.otpCode.updateMany({
      where: { userId: user.id, used: false },
      data: { used: true },
    }),
    prisma.otpCode.create({
      data: { code, userId: user.id, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
    }),
  ]);
  // Whether this address has an account is nobody's business, so a failure is told to the admins only
  keepAlive(sendOtpEmail(user.email, code).catch((e) => alarm("code by mail", e)));
  return true;
}

/**
 * Check a code and use it up. Every try counts first, in one atomic update,
 * so parallel guesses cannot get past the limit.
 */
export async function consumeUserOtp(userId: string, code: unknown): Promise<boolean> {
  if (typeof code !== "string") return false;
  const otp = await prisma.otpCode.findFirst({
    where: { userId, used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return false;

  const counted = await prisma.otpCode.updateMany({
    where: { id: otp.id, used: false, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0 || otp.code !== code) return false;

  const used = await prisma.otpCode.updateMany({
    where: { id: otp.id, used: false },
    data: { used: true },
  });
  return used.count === 1;
}
