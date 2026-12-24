const KEY = "after-login";

/** Remember a page of ours for somebody who first has to sign up. It lasts as long as the tab. */
export function goAfterLogin(path: string): void {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    // Private windows may refuse. The person then lands on the home page.
  }
}

/** Where to go now that somebody has signed in. Asked once, or with `keep` before the sign-in is over. */
export function pageAfterLogin({ keep = false } = {}): string {
  try {
    const path = sessionStorage.getItem(KEY);
    if (!keep) sessionStorage.removeItem(KEY);
    if (path) return path;
  } catch {
    // The same private windows
  }
  return "/dashboard";
}
