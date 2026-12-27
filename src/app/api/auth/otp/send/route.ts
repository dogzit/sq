import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendOtpEmail } from "@/lib/email";
import { alarm } from "@/lib/alarm";
import { mailProblem } from "@/lib/mail-problem";
import { OTP_TTL_MS, findUserByEmail, generateOtp, issueUserOtp, normalizeEmail } from "@/lib/otp";
import { rateLimit, rateLimitByIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const { success } = await rateLimitByIp(request, "otp-send", { maxRequests: 60, windowMs: 10 * 60_000 });
    if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const body = await request.json();
    const email = normalizeEmail(body.email);

    if (!email) {
      return NextResponse.json({ error: "Имэйл шаардлагатай" }, { status: 400 });
    }

    // Case 1: Pending signup — update the OTP code
    const pending = await prisma.pendingSignup.findUnique({ where: { email } });
    if (pending) {
      const perEmail = await rateLimit(`otp-send:${email}`, { maxRequests: 5, windowMs: 15 * 60_000 });
      if (!perEmail.success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

      const code = generateOtp();
      await prisma.pendingSignup.update({
        where: { email },
        data: { otpCode: code, attempts: 0, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
      });
      // Wait for the mail server, as the sign-up itself does: without the code nobody can go on
      try {
        await sendOtpEmail(email, code);
      } catch (e) {
        return mailProblem("POST /api/auth/otp/send", e);
      }
      return NextResponse.json({ sent: true });
    }

    // Case 2: Existing user (login re-verify). The answer is the same either way:
    // don't reveal whether email exists
    const user = await findUserByEmail(body.email);
    if (user) await issueUserOtp(user);

    return NextResponse.json({ sent: true });
  } catch (error) {
    alarm("POST /api/auth/otp/send", error);
    return NextResponse.json({ error: "Баталгаажуулах код илгээж чадсангүй" }, { status: 500 });
  }
}
