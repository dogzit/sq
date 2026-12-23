import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { sendOtpEmail } from "@/lib/email";
import { isUniqueViolation } from "@/lib/db-errors";
import { keepAlive } from "@/lib/keep-alive";
import { OTP_TTL_MS, generateOtp, normalizeEmail } from "@/lib/otp";
import { rateLimit, rateLimitByIp } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const { success } = rateLimitByIp(request, "register", { maxRequests: 3, windowMs: 60_000 });
    if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { username, displayName, password } = parsed.data;
    const email = normalizeEmail(parsed.data.email);

    const perEmail = rateLimit(`register:${email}`, { maxRequests: 5, windowMs: 15 * 60_000 });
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
        otpCode: code,
        attempts: 0,
        expiresAt,
      },
      create: {
        email,
        username,
        displayName,
        passwordHash,
        otpCode: code,
        expiresAt,
      },
    });

    keepAlive(sendOtpEmail(email, code));

    return NextResponse.json({ needsVerification: true, email });
  } catch (error) {
    // Someone else is signing up with this username right now
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Хэрэглэгчийн нэр бүртгэлтэй байна" }, { status: 409 });
    }
    console.error("Register error:", error);
    return NextResponse.json({ error: "Серверийн алдаа" }, { status: 500 });
  }
}
