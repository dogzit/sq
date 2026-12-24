import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { SIGNUP, googleOn, openPerson } from "@/lib/google";
import { inviterOf } from "@/lib/invites";
import { LEGAL_VERSION, isMinor } from "@/lib/legal";
import { rateLimitByIp } from "@/lib/rate-limit";
import { createPlayer } from "@/lib/signup";
import { googleRegisterSchema, guardianProblem } from "@/lib/validations";

const taken = () => NextResponse.json({ error: "Хэрэглэгчийн нэр бүртгэлтэй байна" }, { status: 409 });

/** The rest of a sign-up with Google. The email comes from the cookie, never from the form, and needs no code. */
export async function POST(request: Request) {
  const { success } = await rateLimitByIp(request, "register", { maxRequests: 100, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const jar = await cookies();
  const person = googleOn() ? await openPerson(jar.get(SIGNUP.name)?.value) : null;
  if (!person) return NextResponse.json({ error: "Хугацаа дууссан байна. Google-ээр дахин эхлээрэй" }, { status: 401 });

  const parsed = googleRegisterSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { username, displayName, birthDate, guardianEmail, joinCode, by } = parsed.data;
  const problem = guardianProblem(birthDate, person.email, guardianEmail);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  // Somebody who is typing the code of an email right now keeps the name as well
  const [user, waiting] = await Promise.all([
    prisma.user.findFirst({ where: { OR: [{ username }, { email: person.email }, { googleId: person.sub }] }, select: { username: true } }),
    prisma.pendingSignup.count({ where: { username, email: { not: person.email }, expiresAt: { gt: new Date() } } }),
  ]);
  if (user && user.username !== username) return NextResponse.json({ error: "Имэйл бүртгэлтэй байна. Нэвтэрнэ үү" }, { status: 409 });
  if (user || waiting) return taken();

  try {
    const created = await createPlayer(
      {
        email: person.email,
        googleId: person.sub,
        username,
        displayName,
        // Nobody knows this one. "Forgot password" sets a real one for whoever wants it.
        passwordHash: await hashPassword(randomBytes(32).toString("base64url")),
        birthDate,
        termsVersion: LEGAL_VERSION,
        termsAcceptedAt: new Date(),
        joinCode: joinCode ?? null,
        invitedById: await inviterOf(joinCode, by),
      },
      isMinor(birthDate) ? (guardianEmail ?? null) : null,
    );
    jar.delete(SIGNUP.name);
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    if (isUniqueViolation(e)) return taken();
    throw e;
  }
}
