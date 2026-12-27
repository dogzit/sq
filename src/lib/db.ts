import { neonConfig } from "@neondatabase/serverless";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";
import { onWorkers } from "@/lib/workers";

if (typeof window === "undefined" && !onWorkers) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- ws is a CJS package; dynamic require avoids bundling it for the browser
  const ws = require("ws");
  neonConfig.webSocketConstructor = ws;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function connectionTo(connectionString: string) {
  // A Postgres on this computer has no Neon in front of it. Never the case on the live site.
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(connectionString)) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- only loaded where it is needed
    const { PrismaPg } = require("@prisma/adapter-pg") as typeof import("@prisma/adapter-pg");
    return new PrismaPg({ connectionString, ...(onWorkers && { idleTimeoutMillis: 1000 }) });
  }
  // An open connection keeps a request on Workers alive, so there it closes soon after the last query
  return new PrismaNeon({ connectionString, ...(onWorkers && { idleTimeoutMillis: 1000 }) });
}

/**
 * On Workers a connection belongs to the request that opened it, so every request has a client of its own.
 * One client for all of them does not work, even when each request brings its own connection:
 * Prisma then lets one request wait for the promise of another, and Workers stops both.
 */
const ofRequest = new WeakMap<object, PrismaClient>();
function clientOfRequest(): PrismaClient {
  const { ctx } = getCloudflareContext();
  let client = ofRequest.get(ctx);
  if (!client) ofRequest.set(ctx, (client = createPrismaClient()));
  return client;
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL олдсонгүй! .env файлаа шалгана уу.");
  }

  return new PrismaClient({ adapter: connectionTo(connectionString) });
}

// Lazy singleton — only connects when first accessed at runtime, not at build time
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (onWorkers) return (clientOfRequest() as any)[prop];
    if (!globalForPrisma.prisma) {
      globalForPrisma.prisma = createPrismaClient();
    }
    return (globalForPrisma.prisma as any)[prop];
  },
});
