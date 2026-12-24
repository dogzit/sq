import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { askGuardian } from "@/lib/consent";
import { keepAlive } from "@/lib/keep-alive";
import { isMinor } from "@/lib/legal";
import { joinWaiting } from "@/lib/lobbies";
import { startSession } from "@/lib/auth";
import { OTP_MAX_ATTEMPTS, consumeUserOtp, findUserByEmail, normalizeEmail } from "@/lib/otp";
import { rateLimitByIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const { success } = await rateLimitByIp(request, "otp-verify", { maxRequests: 150, windowMs: 10 * 60_000 });
    if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const body = await request.json();
    const email = normalizeEmail(body.email);
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!email || !code) {
      return NextResponse.json({ error: "Имэйл болон код шаардлагатай" }, { status: 400 });
    }

    // Case 1: New signup — check PendingSignup
    const pending = await prisma.pendingSignup.findUnique({ where: { email } });

    if (pending) {
      // Count the try before looking at the code, so parallel guesses share one limit
      const counted = await prisma.pendingSignup.updateMany({
        where: { id: pending.id, attempts: { lt: OTP_MAX_ATTEMPTS } },
        data: { attempts: { increment: 1 } },
      });
      if (counted.count === 0) {
        return NextResponse.json({ error: "Хэт олон буруу оролдлого. Шинэ код авна уу" }, { status: 429 });
      }
      if (pending.otpCode !== code) {
        return NextResponse.json({ error: "Код буруу байна" }, { status: 401 });
      }
      if (pending.expiresAt < new Date()) {
        return NextResponse.json({ error: "Кодны хугацаа дууссан" }, { status: 401 });
      }

      // Double-check uniqueness before creating
      const conflict = await prisma.user.findFirst({
        where: { OR: [{ email }, { username: pending.username }] },
      });
      if (conflict) {
        await prisma.pendingSignup.delete({ where: { id: pending.id } });
        return NextResponse.json({ error: "Имэйл эсвэл хэрэглэгчийн нэр бүртгэлтэй байна" }, { status: 409 });
      }

      // Create user + delete pending in one transaction
      const user = await prisma.$transaction(async (tx) => {
        // Who sent the link may have left since then
        const inviter = pending.invitedById && (await tx.user.findUnique({ where: { id: pending.invitedById }, select: { id: true } }));
        const newUser = await tx.user.create({
          data: {
            email: pending.email,
            username: pending.username,
            displayName: pending.displayName,
            passwordHash: pending.passwordHash,
            emailVerified: true,
            birthDate: pending.birthDate,
            termsVersion: pending.termsVersion,
            termsAcceptedAt: pending.termsVersion ? pending.createdAt : null,
            joinCode: pending.joinCode,
            invitedById: inviter ? inviter.id : null,
          },
        });
        await tx.pendingSignup.delete({ where: { id: pending.id } });
        return newUser;
      });

      if (pending.guardianEmail) keepAlive(askGuardian(user, pending.guardianEmail));
      await startSession(user);
      // Under 18 the team waits for the parent's answer (see /api/consent)
      const team = isMinor(user.birthDate) ? null : await joinWaiting(user.id);

      return NextResponse.json({
        verified: true,
        lobbyId: team?.id ?? null,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          displayName: user.displayName,
        },
      });
    }

    // Case 2: Existing user re-verifying (login flow)
    const user = await findUserByEmail(body.email);
    if (!user) {
      return NextResponse.json({ error: "Код буруу байна" }, { status: 401 });
    }

    if (!(await consumeUserOtp(user.id, code))) {
      return NextResponse.json({ error: "Код буруу эсвэл хугацаа дууссан" }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, lastActiveAt: new Date() },
    });

    await startSession(user);

    return NextResponse.json({
      verified: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
      },
    });
  } catch (error) {
    console.error("OTP verify error:", error);
    return NextResponse.json({ error: "Баталгаажуулалт амжилтгүй боллоо" }, { status: 500 });
  }
}
