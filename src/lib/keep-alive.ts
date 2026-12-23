import { after } from "next/server";

/**
 * Keep a serverless function running until background work finishes.
 * The work starts at once; the response does not wait for it.
 */
export function keepAlive(work: Promise<unknown>): void {
  const safe = work.catch((err) => console.error("[background]", err));
  try {
    after(() => safe);
  } catch {
    // Called outside a request (scripts, tests): nothing to keep alive.
  }
}
