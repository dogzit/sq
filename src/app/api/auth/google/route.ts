import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { FLOW, startGoogle } from "@/lib/google";
import { rateLimitByIp } from "@/lib/rate-limit";

/** The way to Google. Opened as a page, not fetched. */
export async function GET(request: Request) {
  const { success } = await rateLimitByIp(request, "google", { maxRequests: 150, windowMs: 10 * 60_000 });
  const start = success ? await startGoogle(request) : null;
  if (!start) return NextResponse.redirect(new URL("/login?google=again", request.url));
  (await cookies()).set(FLOW.name, start.flow, FLOW.options);
  return NextResponse.redirect(start.url);
}
