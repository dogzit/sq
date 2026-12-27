import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { getJwtSecret } from "@/lib/jwt-secret";
import { normalizeEmail } from "@/lib/otp";
import { rateLimit } from "@/lib/rate-limit";

// People who come from salyut.space, our own New Year app, with an introduction in their hands.
//
// 1. The button there makes a token with an id, an email and a name. It lasts ten minutes and is signed
//    with a secret that only the two apps know. It stands behind the # of /salyut, which no server sees.
// 2. /salyut greets them. Only a press on the button sends the token to /api/auth/salyut.
// 3. Whoever came this way before is signed in. Somebody new gets no row in the database yet, only a
//    cookie, and at /register/salyut still gives a birth date, the terms and, under 18, a parent.

const LIFETIME_MS = 10 * 60_000;

function secret(): Uint8Array | null {
  const value = process.env.SALYUT_SECRET ?? "";
  return value.length >= 32 ? new TextEncoder().encode(value) : null;
}
export const salyutOn = (): boolean => !!secret();

export interface SalyutPerson {
  /** The id of the account at Salyut. An email can move to another person, this cannot. */
  sub: string;
  email: string;
  name: string;
}

/** The person behind an introduction, or null when it is not from Salyut, too old or already used. */
export async function openIntroduction(token: string): Promise<SalyutPerson | null> {
  const key = secret();
  if (!key) return null;
  const payload = await jwtVerify<{ email?: string; name?: string }>(token, key, {
    algorithms: ["HS256"],
    issuer: "salyut",
    audience: "sidequest",
    maxTokenAge: "10m",
    requiredClaims: ["sub", "exp", "jti"],
  }).then((r) => r.payload, () => null);
  const email = normalizeEmail(payload?.email);
  if (!payload?.sub || !payload.jti || !email) return null;

  // Once. The counter lives in the database, so every server knows about it.
  const { success } = await rateLimit(`salyut-once:${payload.jti}`, { maxRequests: 1, windowMs: 2 * LIFETIME_MS });
  return success ? { sub: payload.sub, email, name: (payload.name ?? "").trim().slice(0, 50) } : null;
}

export const SALYUT_SIGNUP = {
  name: "salyut-signup",
  options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 60 },
} as const;

/** A key of its own, so that this cookie can never pass for a login token or for the one of Google */
const sealKey = () => createHash("sha256").update("salyut:").update(getJwtSecret()).digest();

export const sealSalyut = ({ sub, email, name }: SalyutPerson) =>
  new SignJWT({ sub, email, name }).setProtectedHeader({ alg: "HS256" }).setAudience("signup").setExpirationTime(`${SALYUT_SIGNUP.options.maxAge}s`).sign(sealKey());

export async function openSalyutSignup(token: string | undefined): Promise<SalyutPerson | null> {
  if (!token || !salyutOn()) return null;
  return jwtVerify(token, sealKey(), { audience: "signup" }).then((r) => r.payload as unknown as SalyutPerson, () => null);
}
