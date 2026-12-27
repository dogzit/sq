/** True on Cloudflare Workers, false on Vercel, on a computer and in tests. */
export const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
