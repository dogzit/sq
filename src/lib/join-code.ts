import { useSyncExternalStore } from "react";
import { INVITE_MARK } from "@/lib/invite-rules";

const never = () => () => {};

/** Team code from a /join link. It stays in the address while somebody signs up or in. */
export function useJoinCode(): string {
  return useSyncExternalStore(
    never,
    () => new URLSearchParams(window.location.search).get("join")?.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6) ?? "",
    () => "",
  );
}

/** The mark of the friend who sent that link, or nothing. It stays in the address as well. */
export function useInviteMark(): string {
  return useSyncExternalStore(
    never,
    () => new URLSearchParams(window.location.search).get("by")?.match(INVITE_MARK)?.[0] ?? "",
    () => "",
  );
}
