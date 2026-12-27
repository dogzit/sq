import { createHmac } from "node:crypto";
import { prisma } from "@/lib/db";
import { getJwtSecret } from "@/lib/jwt-secret";
import { onWorkers } from "@/lib/workers";

interface Limit {
  maxRequests?: number;
  windowMs?: number;
}

/** Emails and IP addresses are part of the keys, so only a keyed hash is stored. */
const hash = (key: string) => createHmac("sha256", getJwtSecret()).update(key).digest("base64url");

/**
 * Count one request against a limit. The counter lives in Postgres, so every server instance
 * shares it and a restart does not reset it. The window starts with the first request.
 */
export async function rateLimit(
  key: string,
  { maxRequests = 5, windowMs = 60 * 1000 }: Limit = {},
): Promise<{ success: boolean; remaining: number }> {
  const [{ count }] = await prisma.$queryRaw<[{ count: number }]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${hash(key)}, 1, (now() AT TIME ZONE 'utc') + ${windowMs}::float8 * interval '1 millisecond')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= now() AT TIME ZONE 'utc' THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now() AT TIME ZONE 'utc' THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return { success: count <= maxRequests, remaining: Math.max(0, maxRequests - count) };
}

/**
 * A whole school can sit behind one IP address, so these limits only stop floods.
 * Guessing is stopped by the limits per account and per code.
 */
export function rateLimitByIp(request: { headers: Headers }, endpoint: string, limit?: Limit) {
  // Cloudflare writes this one itself. The first address of x-forwarded-for is there whatever the visitor sent.
  const ip = (onWorkers && request.headers.get("cf-connecting-ip"))
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || "unknown";
  return rateLimit(`${endpoint}:${ip}`, limit);
}
