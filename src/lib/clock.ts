/** For `useSyncExternalStore`: look at the clock again every minute. */
export const everyMinute = (notify: () => void) => {
  const t = setInterval(notify, 60_000);
  return () => clearInterval(t);
};
