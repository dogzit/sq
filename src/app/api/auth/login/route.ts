import { NextResponse } from "next/server";
import { alarm } from "@/lib/alarm";
import { prisma } from "@/lib/db";
import { startSession, verifyPassword } from "@/lib/auth";
import { findUserByEmail, issueUserOtp, normalizeEmail } from "@/lib/otp";
import { rateLimit, rateLimitByIp } from "@/lib/rate-limit";
import { liveStreak } from "@/lib/streak";
import { loginSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const { success } = await rateLimitByIp(request, "login", { maxRequests: 150, windowMs: 10 * 60_000 });
    if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { email, password } = parsed.data;

    // Per account as well as per IP, so many IPs cannot guess one password
    const perEmail = await rateLimit(`login:${normalizeEmail(email)}`, { maxRequests: 20, windowMs: 15 * 60_000 });
    if (!perEmail.success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const user = await findUserByEmail(email);
    if (!user) {
      return NextResponse.json({ error: "Имэйл эсвэл нууц үг буруу байна" }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Имэйл эсвэл нууц үг буруу байна" }, { status: 401 });
    }

    // If email not verified, send OTP and require verification
    if (!user.emailVerified) {
      await issueUserOtp(user);

      return NextResponse.json({
        needsVerification: true,
        email: user.email,
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    await startSession(user);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        xp: user.xp,
        level: user.level,
        streak: liveStreak(user),
      },
    });
  } catch (error) {
    alarm("POST /api/auth/login", error);
    return NextResponse.json({ error: "Серверийн алдаа" }, { status: 500 });
  }
}
