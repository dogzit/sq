import { keepAlive } from "@/lib/keep-alive";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";

const HOUR = 60 * 60 * 1000;
/** One broken thing must not fill a phone with messages */
const A_DAY = 20;

/** The last line of a long message says what went wrong; Prisma puts the code of the call above it. Numbers and addresses of people never belong here. */
export function shortReason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const line = text.split("\n").map((l) => l.trim()).filter(Boolean).at(-1) ?? "";
  return line.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "…@…").slice(0, 160) || "Тайлбаргүй алдаа";
}

/** Tells the admins in the app and on their phones, the same place once an hour. `place` is the route, never an address with somebody's id in it. */
export async function tellAdmins(place: string, error: unknown): Promise<void> {
  try {
    if (!(await rateLimit(`alarm:${place}`, { maxRequests: 1, windowMs: HOUR })).success) return;
    if (!(await rateLimit("alarm:all", { maxRequests: A_DAY, windowMs: 24 * HOUR })).success) return;
    await notifyAdmins({ type: "app_error", title: "Апп дээр алдаа гарлаа", body: `${place}: ${shortReason(error)}` });
  } catch {
    // With the database gone nobody can be told, and that is no second fault
  }
}

/** Something broke that the person could not help: into the log and to the admins, without waiting for either. */
export function alarm(place: string, error: unknown): void {
  console.error(`[${place}]`, error);
  keepAlive(tellAdmins(place, error));
}
