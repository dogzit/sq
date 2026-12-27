import { NextResponse } from "next/server";
import { alarm } from "@/lib/alarm";
import { findUserByEmail, issueUserOtp } from "@/lib/otp";
import { rateLimitByIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const { success } = await rateLimitByIp(request, "forgot-password", { maxRequests: 30, windowMs: 10 * 60_000 });
    if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({ error: "Имэйл шаардлагатай" }, { status: 400 });
    }

    const user = await findUserByEmail(email);

    // Don't reveal whether email exists
    if (!user) {
      return NextResponse.json({ sent: true });
    }

    await issueUserOtp(user);

    return NextResponse.json({ sent: true });
  } catch (error) {
    alarm("POST /api/auth/forgot-password", error);
    return NextResponse.json({ error: "Сэргээх код илгээж чадсангүй" }, { status: 500 });
  }
}
