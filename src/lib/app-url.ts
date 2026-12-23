/** Public address of this site for links in emails and payment callbacks, or null when none is configured. */
export function appBaseUrl(): string | null {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercel ? `https://${vercel}` : null) ||
    process.env.NEXTAUTH_URL;
  return base ? base.replace(/\/+$/, "") : null;
}
