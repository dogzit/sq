import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { getJwtSecret } from "@/lib/jwt-secret";
import { graceUntil, needOf } from "@/lib/legal";
import { liveStreak } from "@/lib/streak";

export interface JWTPayload {
  userId: string;
  username: string;
  /** User.sessionVersion at login. Tokens from before a password reset no longer match. */
  sv?: number;
}

const SESSION_SECONDS = 60 * 60 * 24 * 7;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createToken(payload: JWTPayload) {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

/** Sign a token for this user and store it in the login cookie. */
export async function startSession(user: { id: string; username: string; sessionVersion: number }) {
  const { cookies } = await import("next/headers");
  const token = await createToken({
    userId: user.id,
    username: user.username,
    sv: user.sessionVersion,
  });
  const cookieStore = await cookies();
  cookieStore.set("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_SECONDS,
    path: "/",
  });
}

/**
 * The signed-in person, even when they may not use the app yet. Only for the pages that settle
 * that: `need` says what is missing. Everything else uses getCurrentUser().
 */
export async function getSessionUser() {
  // Dynamic import to avoid bundling in middleware
  const { cookies } = await import("next/headers");
  const { prisma } = await import("./db");

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
      xp: true,
      coins: true,
      level: true,
      streak: true,
      lastStreakDate: true,
      isProfileComplete: true,
      birthDate: true,
      phone: true,
      interests: true,
      isSafeMode: true,
      safeModeExpires: true,
      isAdmin: true,
      plusUntil: true,
      equippedFrameValue: true,
      equippedTitle: true,
      sessionVersion: true,
      createdAt: true,
      termsVersion: true,
      suspendedAt: true,
      guardianConsent: { select: { status: true, email: true, createdAt: true } },
    },
  });
  if (!user) return null;

  const { sessionVersion, createdAt, termsVersion, suspendedAt, guardianConsent, ...row } = user;
  const current = { ...row, streak: liveStreak(row) };
  if ((payload.sv ?? 0) !== sessionVersion) return null;

  const state = { ...current, createdAt, termsVersion, suspendedAt, guardianConsent };
  return {
    ...current,
    need: needOf(state),
    guardian: guardianConsent && { status: guardianConsent.status, email: guardianConsent.email, graceUntil: graceUntil(state) },
  };
}

/** The signed-in player. Null as well while terms or a parent's consent are missing, or when suspended. */
export async function getCurrentUser() {
  const session = await getSessionUser();
  if (!session || session.need) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- taken out so that no route sends them on
  const { need, guardian, ...user } = session;
  return user;
}
