import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAppRoom } from "@/lib/app-rooms";
import { getJwtSecret } from "@/lib/jwt-secret";
import { SESSION_COOKIE, renewedToken, verifyToken } from "@/lib/session-token";

const publicPaths = [
  "/login",
  "/register",
  "/verify",
  "/forgot-password",
  // The link of a team, opened by people who have no account yet
  "/join/",
  // The QR code of a certificate. The page that makes one is /certificate and needs a sign-in.
  "/certificate/",
  // Where the button on salyut.space leads
  "/salyut",
  "/help",
  // For teachers who want to bring their class
  "/class",
  "/impact",
  "/terms",
  "/privacy",
  // Parents answer here without an account
  "/consent",
  "/api/consent",
  "/api/auth/login",
  "/api/auth/google",
  "/api/auth/salyut",
  "/api/auth/register",
  "/api/auth/otp",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  // QPay has no session. The route checks every payment with QPay itself.
  "/api/payments/callback",
];

// Static file extensions that should never go through proxy
const staticExtensions = /\.(html|png|jpg|jpeg|gif|svg|ico|webp|js|css|woff|woff2|ttf|json|xml|txt|webmanifest)$/i;

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static files entirely
  if (staticExtensions.test(pathname)) {
    return NextResponse.next();
  }

  // Skip known static directories
  if (
    pathname.startsWith("/icons") ||
    pathname.startsWith("/models/") ||
    pathname.startsWith("/screenshots") ||
    pathname.startsWith("/_next")
  ) {
    return NextResponse.next();
  }

  // The front page is for visitors. A signed-in person goes straight to the game.
  if (pathname === "/") {
    return request.cookies.has("token") && !request.nextUrl.searchParams.has("lang")
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : NextResponse.next();
  }

  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Vercel Cron GET requests — let through, route checks CRON_SECRET
  if (pathname.startsWith("/api/cron/") && request.method === "GET") {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;
  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // An address with a typing mistake: "nothing here" helps, a sign-in does not.
    // It is answered from an address that surely has no page, so no odd spelling can open a real one.
    if (!isAppRoom(pathname)) return NextResponse.rewrite(new URL("/nothing-here", request.url));
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Read first: a missing secret is a server fault, not a bad token.
  getJwtSecret();
  const payload = await verifyToken(token);
  if (!payload) {
    const response = pathname.startsWith("/api/")
      ? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      : NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("token");
    return response;
  }

  const headers = new Headers(request.headers);
  headers.set("x-user-id", payload.userId);
  headers.set("x-username", payload.username);
  const response = NextResponse.next({ request: { headers } });
  // Whoever keeps coming back stays signed in. Pages only: an API answer that signs out must have the last word.
  const renewed = pathname.startsWith("/api/") ? null : await renewedToken(payload);
  if (renewed) response.cookies.set("token", renewed, SESSION_COOKIE);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
