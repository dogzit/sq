import { createHash, randomBytes } from "node:crypto";
import { SignJWT, createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { appBaseUrl } from "@/lib/app-url";
import { INVITE_MARK } from "@/lib/invite-rules";
import { getJwtSecret } from "@/lib/jwt-secret";
import { normalizeEmail } from "@/lib/otp";

// Sign-in with Google: OpenID Connect, code flow with PKCE. It stays hidden until both keys are set.
//
// 1. /api/auth/google sends the person to Google and keeps the secrets of this one try in a cookie.
// 2. Google sends them back to /api/auth/google/callback. Whoever has an account is signed in.
// 3. Somebody new gets no row in the database yet, only a cookie with the answer of Google.
//    At /register/google they still give a birth date, the terms and, under 18, a parent.

const AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const CERTS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const ISSUER = ["https://accounts.google.com", "accounts.google.com"];

function keys() {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = process.env;
  return id && secret ? { id, secret } : null;
}
export const googleOn = (): boolean => !!keys();

/** The address that is written down in the Google console, letter for letter */
const callbackUrl = (request: Request) => `${appBaseUrl() ?? new URL(request.url).origin}/api/auth/google/callback`;

const cookie = (path: string, maxAge: number) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path, maxAge }) as const;
export const FLOW = { name: "google-flow", options: cookie("/api/auth/google", 10 * 60) };
export const SIGNUP = { name: "google-signup", options: cookie("/", 30 * 60) };

/** A key of its own, so that none of these cookies can ever pass for a login token, or the other way round */
const sealKey = () => createHash("sha256").update("google:").update(getJwtSecret()).digest();
const seal = (content: JWTPayload, use: string, seconds: number) =>
  new SignJWT(content).setProtectedHeader({ alg: "HS256" }).setAudience(use).setExpirationTime(`${seconds}s`).sign(sealKey());
async function open<T>(token: string | undefined, use: string): Promise<T | null> {
  if (!token) return null;
  return jwtVerify(token, sealKey(), { audience: use }).then((r) => r.payload as T, () => null);
}

const random = () => randomBytes(32).toString("base64url");

/** What goes with somebody through the sign-in: the team and the friend of a link, and a page of ours */
export interface Carry {
  join: string;
  by: string;
  next: string;
}
export function readCarry(params: URLSearchParams): Carry {
  const next = params.get("next") ?? "";
  return {
    join: params.get("join")?.match(/^[A-Z2-9]{6}$/)?.[0] ?? "",
    by: params.get("by")?.match(INVITE_MARK)?.[0] ?? "",
    // Only a page of ours: "//evil.mn" and "/\\evil.mn" are addresses of somebody else
    next: /^\/[a-z][\w/-]*(\?[\w=&-]*)?$/i.test(next) ? next : "",
  };
}

interface Flow extends Carry {
  state: string;
  nonce: string;
  verifier: string;
}

/** The address at Google, and the cookie that has to come back with the answer. Null without keys. */
export async function startGoogle(request: Request): Promise<{ url: string; flow: string } | null> {
  const app = keys();
  if (!app) return null;
  const flow: Flow = { state: random(), nonce: random(), verifier: random(), ...readCarry(new URL(request.url).searchParams) };
  const query = new URLSearchParams({
    client_id: app.id,
    redirect_uri: callbackUrl(request),
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return { url: `${AUTHORIZE}?${query}`, flow: await seal({ ...flow }, "flow", FLOW.options.maxAge) };
}
export const openFlow = (token: string | undefined) => open<Flow>(token, "flow");

export interface GooglePerson {
  sub: string;
  email: string;
  name: string;
  /**
   * False for a Google account with a foreign mailbox: Google saw that address once and cannot say
   * whose it is today, so our own code by email has to ask.
   */
  ownsEmail: boolean;
}
type Newcomer = Pick<GooglePerson, "sub" | "email" | "name">;
export const sealPerson = ({ sub, email, name }: Newcomer) => seal({ sub, email, name }, "signup", SIGNUP.options.maxAge);
export const openPerson = (token: string | undefined) => open<Newcomer>(token, "signup");

/** Trade the code of Google for the person behind it. Null when anything does not fit. */
export async function finishGoogle(request: Request, code: string, flow: Flow): Promise<GooglePerson | null> {
  const app = keys();
  if (!app) return null;
  try {
    const res = await fetch(TOKEN, {
      method: "POST",
      body: new URLSearchParams({ code, client_id: app.id, client_secret: app.secret, redirect_uri: callbackUrl(request), grant_type: "authorization_code", code_verifier: flow.verifier }),
      signal: AbortSignal.timeout(10_000),
    });
    const answer = await res.json();
    if (!res.ok) throw new Error(`${res.status} ${answer?.error ?? ""}`);
    const { payload } = await jwtVerify<{ nonce?: string; email?: string; email_verified?: boolean | string; hd?: string; given_name?: string; name?: string }>(answer.id_token, CERTS, { issuer: ISSUER, audience: app.id });
    const email = normalizeEmail(payload.email);
    if (payload.nonce !== flow.nonce || !payload.sub || !email) throw new Error("the token does not belong to this try");
    const ownsEmail = String(payload.email_verified) === "true" && (email.endsWith("@gmail.com") || !!payload.hd);
    return { sub: payload.sub, email, name: (payload.given_name || payload.name || "").trim().slice(0, 50), ownsEmail };
  } catch (e) {
    console.error("[google] sign-in failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
