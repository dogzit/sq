import { useRouter } from "next/navigation";

/** Is there a page of this app before this one? Where the browser can tell them apart, another site does not count. */
const hasPageBefore = () =>
  (window as Window & { navigation?: { canGoBack: boolean } }).navigation?.canGoBack ?? window.history.length > 1;

/**
 * Back to the page before this one. Somebody who opened this one from a message or a link has none:
 * they go to the start page, which is home for a player and the front page for a guest.
 */
export function useBack() {
  const router = useRouter();
  return () => (hasPageBefore() ? router.back() : router.replace("/"));
}
