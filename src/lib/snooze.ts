/** "Later" means a week, not for ever. Keeps the moment in this browser only. */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const snooze = (key: string) => localStorage.setItem(key, String(Date.now()));

export function isSnoozed(key: string): boolean {
  const at = Number(localStorage.getItem(key));
  return at > 0 && Date.now() - at < WEEK_MS;
}
