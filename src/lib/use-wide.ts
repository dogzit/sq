import { useSyncExternalStore } from "react";

const watch = (query: string) => ({
  subscribe: (notify: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
  },
  now: () => window.matchMedia(query).matches,
});

/** The same widths as `lg` and `xl` in Tailwind */
const STORES = { lg: watch("(min-width: 64rem)"), xl: watch("(min-width: 80rem)") };

/**
 * Is the screen as wide as a computer's? Only for parts that may exist once, such as the chat, or that ask the server.
 * Everything else is done in CSS. The server does not know the screen, so there the answer is no.
 */
export const useWide = (size: keyof typeof STORES = "lg") => useSyncExternalStore(STORES[size].subscribe, STORES[size].now, () => false);
