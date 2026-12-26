import { useSyncExternalStore } from "react";
import { mongoliaMonthKey, mongoliaWeekKey } from "@/lib/mongolia-time";

/** For `useSyncExternalStore`: look at the clock again every minute. */
export const everyMinute = (notify: () => void) => {
  const t = setInterval(notify, 60_000);
  return () => clearInterval(t);
};

/** The day the app was built, see next.config.ts */
const built = () => new Date(process.env.BUILT_ON!);

/**
 * The week and the month of now, for what stands on a page before its data comes.
 * The HTML of the pages is written when the app is built, maybe weeks ago, and the browser has to begin with the same picture.
 * So the first one is of the day of the build, and the real one follows at once.
 */
export const useWeekKey = () => useSyncExternalStore(everyMinute, () => mongoliaWeekKey(), () => mongoliaWeekKey(built()));
export const useMonthKey = () => useSyncExternalStore(everyMinute, () => mongoliaMonthKey(), () => mongoliaMonthKey(built()));
