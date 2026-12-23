/** Signing key for login tokens. Production refuses to run on the public fallback. */
export function getJwtSecret(): Uint8Array {
  const value = process.env.JWT_SECRET;
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production");
  }
  return new TextEncoder().encode(value || "fallback-secret-dev-only");
}
