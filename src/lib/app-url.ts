const FIRST_ADDRESS = "https://zugazuni.vercel.app";
const ADDRESS_FOR_PEOPLE = "https://quest.salyut.space";

/** Public address of this site for technical things such as payment callbacks, or null when none is configured. */
export function appBaseUrl(): string | null {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercel ? `https://${vercel}` : null) ||
    process.env.NEXTAUTH_URL;
  return base ? base.replace(/\/+$/, "") : null;
}

/**
 * The address that people read: in letters, on cards and posters, in search results. The same app answers at both addresses.
 * The first one stays for older sessions, push and the Android shell, and is not advertised any more.
 */
export function addressForPeople(): string | null {
  const base = appBaseUrl();
  return base === FIRST_ADDRESS ? ADDRESS_FOR_PEOPLE : base;
}
