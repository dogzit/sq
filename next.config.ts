import type { NextConfig } from "next";
import { mongoliaDateKey } from "./src/lib/mongolia-time";

const isDev = process.env.NODE_ENV === "development";

/**
 * Where a page may load things from. A new outside service has to be added here, or the browser blocks it.
 * Next.js and the theme script need inline scripts. The push-up counter compiles WebAssembly. Only development needs eval.
 */
const csp = Object.entries({
  "default-src": "'self'",
  "script-src": `'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src": "'self' 'unsafe-inline'",
  "font-src": "'self'",
  // Photos, map tiles, logos of the banks
  "img-src": "'self' data: blob: https://res.cloudinary.com https://*.basemaps.cartocdn.com https://tile.openstreetmap.org https://qpay.mn https://*.qpay.mn",
  "media-src": "'self' blob: https://res.cloudinary.com",
  // Uploads, live news, error reports
  "connect-src": `'self' https://api.cloudinary.com wss://*.pusher.com https://*.pusher.com https://*.sentry.io${isDev ? " ws:" : ""}`,
  "worker-src": "'self' blob:",
  "object-src": "'none'",
  "frame-src": "'none'",
  "frame-ancestors": "'none'",
  "base-uri": "'self'",
  "form-action": "'self'",
})
  .map(([name, value]) => `${name} ${value}`)
  .join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The HTML of the pages is written on this day, see src/lib/clock.ts
  compiler: { define: { "process.env.BUILT_ON": mongoliaDateKey() } },
  turbopack: {
    resolveAlias: {
      "@mediapipe/pose": "./src/lib/mediapipe-pose-stub.ts",
      ...(process.env.BUILD_TARGET === "cloudflare" && { "@/generated/prisma/client": "./src/generated/prisma-worker/client.ts" }),
    },
  },
  headers: async () => [
    {
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      ],
    },
    {
      source: "/manifest.json",
      headers: [
        { key: "Cache-Control", value: "no-cache" },
        { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
      ],
    },
    {
      // Folders with a version in their name, see public/models
      source: "/models/(.*)",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: csp },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(), usb=(), browsing-topics=()" },
      ],
    },
  ],
};

export default nextConfig;
