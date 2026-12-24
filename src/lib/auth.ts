import bcrypt from "bcryptjs";
import { keepAlive } from "@/lib/keep-alive";
import { graceUntil, needOf } from "@/lib/legal";
import { SESSION_COOKIE, createToken, verifyToken } from "@/lib/session-token";
import { liveStreak } from "@/lib/streak";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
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
  cookieStore.set("token", token, SESSION_COOKIE);
}

/** The last visit is written down once an hour. Reminders and the daily quests go by it. */
const SEEN_EVERY_MS = 60 * 60 * 1000;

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
      lastActiveAt: true,
      reminders: true,
      town: true,
      guardianConsent: { select: { status: true, email: true, createdAt: true } },
    },
  });
  if (!user) return null;

  const { sessionVersion, createdAt, termsVersion, suspendedAt, lastActiveAt, guardianConsent, ...row } = user;
  const current = { ...row, streak: liveStreak(row) };
  if ((payload.sv ?? 0) !== sessionVersion) return null;

  const hourAgo = new Date(Date.now() - SEEN_EVERY_MS);
  if (lastActiveAt < hourAgo) {
    // A page asks for many things at once. The condition lets only the first of them write.
    keepAlive(prisma.user.updateMany({ where: { id: user.id, lastActiveAt: { lt: hourAgo } }, data: { lastActiveAt: new Date() } }));
  }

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
