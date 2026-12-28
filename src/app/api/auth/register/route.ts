import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { alarm } from "@/lib/alarm";
import { hashPassword } from "@/lib/auth";
import { sendOtpEmail } from "@/lib/email";
import { isUniqueViolation } from "@/lib/db-errors";
import { inviterOf } from "@/lib/invites";
import { LEGAL_VERSION, needsParent } from "@/lib/legal";
import { mailProblem } from "@/lib/mail-problem";
import { OTP_TTL_MS, generateOtp, normalizeEmail } from "@/lib/otp";
import { rateLimit, rateLimitByIp } from "@/lib/rate-limit";
import { guardianProblem, registerSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    // Room for a few classes on one school network. Every sign-up sends an email, so the day has a limit too.
    const { success } = await rateLimitByIp(request, "register", { maxRequests: 100, windowMs: 10 * 60_000 });
    if (!success || !(await rateLimitByIp(request, "register-day", { maxRequests: 250, windowMs: 24 * 60 * 60_000 })).success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { username, displayName, password, birthDate } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const problem = guardianProblem(birthDate, email, parsed.data.guardianEmail);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    const consent = {
      birthDate,
      guardianEmail: needsParent(birthDate) ? parsed.data.guardianEmail : null,
      termsVersion: LEGAL_VERSION,
      joinCode: parsed.data.joinCode ?? null,
      invitedById: await inviterOf(parsed.data.joinCode, parsed.data.by),
    };

    const perEmail = await rateLimit(`register:${email}`, { maxRequests: 5, windowMs: 15 * 60_000 });
    if (!perEmail.success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email: { in: [email, parsed.data.email.trim()] } }, { username }] },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: existingUser.username !== username ? "Имэйл бүртгэлтэй байна" : "Хэрэглэгчийн нэр бүртгэлтэй байна" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const code = generateOtp();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    // Unfinished signups must not hold a username forever
    await prisma.pendingSignup.deleteMany({
      where: { username, email: { not: email }, expiresAt: { lt: new Date() } },
    });

    await prisma.pendingSignup.upsert({
      where: { email },
      update: {
        username,
        displayName,
        passwordHash,
        ...consent,
        otpCode: code,
        attempts: 0,
        expiresAt,
      },
      create: {
        email,
        username,
        displayName,
        passwordHash,
        ...consent,
        otpCode: code,
        expiresAt,
      },
    });

    // Wait for the mail server: without the code nobody can go on, so a failure must be told
    try {
      await sendOtpEmail(email, code);
    } catch (e) {
      return mailProblem("POST /api/auth/register", e);
    }

    return NextResponse.json({ needsVerification: true, email });
  } catch (error) {
    // Someone else is signing up with this username right now
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Хэрэглэгчийн нэр бүртгэлтэй байна" }, { status: 409 });
    }
    alarm("POST /api/auth/register", error);
    return NextResponse.json({ error: "Серверийн алдаа" }, { status: 500 });
  }
}
