import { SignJWT, jwtVerify } from "jose";
import { getJwtSecret } from "@/lib/jwt-secret";

// Used by proxy.ts as well, so nothing here may need the database.

export interface JWTPayload {
  userId: string;
  username: string;
  /** User.sessionVersion at login. Tokens from before a password reset no longer match. */
  sv?: number;
}

/** Somebody who does not open the app for this long signs in again. Every visit starts the time anew. */
export const SESSION_DAYS = 60;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;
const RENEW_AFTER_SECONDS = 24 * 60 * 60;

export const SESSION_COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: SESSION_SECONDS,
  path: "/",
} as const;

export async function createToken({ userId, username, sv }: JWTPayload) {
  return new SignJWT({ userId, username, sv })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<(JWTPayload & { iat?: number }) | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload as unknown as JWTPayload & { iat?: number };
  } catch {
    return null;
  }
}

/** A new token for somebody who keeps coming back, at most once a day. Null when the old one is fresh. */
export async function renewedToken(payload: JWTPayload & { iat?: number }, now = Date.now()): Promise<string | null> {
  return now / 1000 - (payload.iat ?? 0) > RENEW_AFTER_SECONDS ? createToken(payload) : null;
}
