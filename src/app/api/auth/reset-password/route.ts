import { NextResponse } from "next/server";
import { alarm } from "@/lib/alarm";
import { prisma } from "@/lib/db";
import { hashPassword, startSession } from "@/lib/auth";
import { consumeUserOtp, findUserByEmail } from "@/lib/otp";
import { rateLimitByIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const { success } = await rateLimitByIp(request, "reset-password", { maxRequests: 60, windowMs: 10 * 60_000 });
    if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const { email, code, newPassword } = await request.json();

    if (!email || !code || !newPassword) {
      return NextResponse.json({ error: "Имэйл, код, шинэ нууц үг шаардлагатай" }, { status: 400 });
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return NextResponse.json({ error: "Нууц үг хамгийн багадаа 6 тэмдэгт байх ёстой" }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return NextResponse.json({ error: "Код буруу байна" }, { status: 401 });
    }

    if (!(await consumeUserOtp(user.id, typeof code === "string" ? code.trim() : code))) {
      return NextResponse.json({ error: "Код буруу эсвэл хугацаа дууссан" }, { status: 401 });
    }

    const passwordHash = await hashPassword(newPassword);

    // The new session version logs every other device out
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, emailVerified: true, sessionVersion: { increment: 1 } },
    });

    // Auto-login after password reset
    await startSession(updated);

    return NextResponse.json({ success: true });
  } catch (error) {
    alarm("POST /api/auth/reset-password", error);
    return NextResponse.json({ error: "Нууц үг солих амжилтгүй боллоо" }, { status: 500 });
  }
}
