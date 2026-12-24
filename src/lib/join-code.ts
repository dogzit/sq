import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Team code from a /join link. It stays in the address while somebody signs up or in. */
export function useJoinCode(): string {
  return useSyncExternalStore(
    never,
    () => new URLSearchParams(window.location.search).get("join")?.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6) ?? "",
    () => "",
  );
}

/** "?join=ABC234" for a link to the other form, or nothing. */
export const joinQuery = (code: string) => (code ? `?join=${code}` : "");
