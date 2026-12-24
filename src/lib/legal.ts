import { ageFromBirthDate } from "@/lib/mongolia-time";

// Safe for client and server.

/** Raise this when the terms or the privacy policy change in meaning. Everybody is asked again. */
export const LEGAL_VERSION = 2;
export const LEGAL_DATE = "2026-12-24";

export const MIN_AGE = 13;
/** Below this age a parent or guardian has to agree (Law on Personal Data Protection, 8.5). */
export const ADULT_AGE = 18;

/** Accounts made before this rule may keep playing while the parent answers. New ones wait. */
const RULE_SINCE = new Date("2026-12-24T00:00:00Z");
export const GRACE_DAYS = 14;

/** Who runs the service. Empty until the owner sets them, and then nothing is shown. */
export const OPERATOR_NAME = process.env.NEXT_PUBLIC_OPERATOR_NAME || "";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_CONTACT_PHONE || "";

export const RELATIONS = ["Ээж", "Аав", "Асран хамгаалагч"] as const;

/** What stands between a signed-in person and the app. Null = nothing. */
export type Need = "suspended" | "terms" | "guardian" | null;

export interface ConsentState {
  createdAt: Date;
  isAdmin: boolean;
  birthDate: Date | null;
  termsVersion: number | null;
  suspendedAt: Date | null;
  guardianConsent: { status: "PENDING" | "GRANTED" | "REFUSED"; createdAt: Date } | null;
}

export const isMinor = (birthDate: Date | null, now = new Date()) => (ageFromBirthDate(birthDate, now) ?? 0) < ADULT_AGE;

/** Last moment an older account may be used without the parent's answer. */
export function graceUntil(u: ConsentState): Date | null {
  if (u.createdAt >= RULE_SINCE || u.guardianConsent?.status !== "PENDING") return null;
  return new Date(u.guardianConsent.createdAt.getTime() + GRACE_DAYS * 86_400_000);
}

/** Database filter for "may be shown to other players": not suspended, and no parent has said no. */
export const VISIBLE = { suspendedAt: null, NOT: { guardianConsent: { is: { status: "REFUSED" as const } } } };

export function needOf(u: ConsentState, now = new Date()): Need {
  if (u.suspendedAt) return "suspended";
  if (u.termsVersion !== LEGAL_VERSION || !u.birthDate) return "terms";
  // An admin runs the service, so nobody has to let them in
  if (u.isAdmin || !isMinor(u.birthDate, now)) return null;
  if (u.guardianConsent?.status === "GRANTED") return null;
  const grace = graceUntil(u);
  return grace && now < grace ? null : "guardian";
}
