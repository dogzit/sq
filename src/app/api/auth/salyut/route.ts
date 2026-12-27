import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser, startSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findUserByEmail } from "@/lib/otp";
import { rateLimitByIp } from "@/lib/rate-limit";
import { SALYUT_SIGNUP, openIntroduction, sealSalyut } from "@/lib/salyut";

/** Somebody from Salyut pressed the button on /salyut. The answer is the page where they go on. */
export async function POST(request: Request) {
  // Generous: at midnight half the phones of one operator press this from the same address, and what they bring is signed
  const { success } = await rateLimitByIp(request, "salyut", { maxRequests: 3000, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const { token } = (await request.json().catch(() => null)) ?? {};
  const person = typeof token === "string" ? await openIntroduction(token) : null;
  // Too old or used: they can still sign up like everybody else
  if (!person) return NextResponse.json({ next: "/register", say: "Товчны хугацаа дууссан байна. Энд бүртгүүлээд үргэлжлүүлээрэй." });

  const linked = await prisma.user.findUnique({ where: { salyutId: person.sub } });
  if (linked) {
    await startSession(await prisma.user.update({ where: { id: linked.id }, data: { lastActiveAt: new Date() } }));
    return NextResponse.json({ next: "/dashboard" });
  }
  // The address has a player already, who signs in the way they always did. Salyut proved it once,
  // maybe months ago, and that is not enough to open somebody's account.
  const known = await findUserByEmail(person.email);
  if (known) {
    return NextResponse.json((await getSessionUser())?.id === known.id ? { next: "/dashboard" } : { next: "/login", say: "Энэ имэйлээр тоглогч бүртгэлтэй байна. Нэвтрээд үргэлжлүүлээрэй." });
  }

  (await cookies()).set(SALYUT_SIGNUP.name, await sealSalyut(person), SALYUT_SIGNUP.options);
  return NextResponse.json({ next: "/register/salyut" });
}
