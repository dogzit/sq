import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { inviterOf } from "@/lib/invites";
import { LEGAL_VERSION, needsParent } from "@/lib/legal";
import { createPlayer } from "@/lib/signup";
import { googleRegisterSchema, guardianProblem } from "@/lib/validations";

const taken = () => NextResponse.json({ error: "Хэрэглэгчийн нэр бүртгэлтэй байна" }, { status: 409 });

/**
 * The rest of a sign-up for somebody whose email Google or Salyut has proven: a player name, the birth
 * date, the terms and maybe a parent. `from` is the account over there that signs in here from now on.
 */
export async function registerProven(request: Request, email: string, from: { googleId: string } | { salyutId: string }): Promise<NextResponse> {
  const parsed = googleRegisterSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { username, displayName, birthDate, guardianEmail, joinCode, by } = parsed.data;
  const problem = guardianProblem(birthDate, email, guardianEmail);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  // Somebody who is typing the code of an email right now keeps the name as well
  const [user, waiting] = await Promise.all([
    prisma.user.findFirst({ where: { OR: [{ username }, { email }, from] }, select: { username: true } }),
    prisma.pendingSignup.count({ where: { username, email: { not: email }, expiresAt: { gt: new Date() } } }),
  ]);
  if (user && user.username !== username) return NextResponse.json({ error: "Имэйл бүртгэлтэй байна. Нэвтэрнэ үү" }, { status: 409 });
  if (user || waiting) return taken();

  try {
    const created = await createPlayer(
      {
        email,
        ...from,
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
      needsParent(birthDate) ? (guardianEmail ?? null) : null,
    );
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    if (isUniqueViolation(e)) return taken();
    throw e;
  }
}
