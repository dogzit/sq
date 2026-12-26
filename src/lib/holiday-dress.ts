import { useSyncExternalStore } from "react";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { holidayById, holidayOn, KEEP, type HolidayId } from "@/lib/holidays";

// What the page wears now. It is written on <html>: the head script puts it there before the first paint, and dress() keeps it right.

const kept = (store: () => Storage, key: string) => {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
};
const keep = (store: () => Storage, key: string, value: string | null) => {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, value);
  } catch {
    // A private window may refuse. Then the choice lives as long as the page.
  }
};
const forever = () => localStorage;
const visit = () => sessionStorage;

const watchDress = (changed: () => void) => {
  const watcher = new MutationObserver(changed);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-holiday"] });
  return () => watcher.disconnect();
};
const worn = () => (document.documentElement.dataset.holiday as HolidayId | undefined) ?? null;

/** The holiday that the app is dressed for. The HTML of the pages knows none, so it comes right after the first picture. */
export const useHoliday = () => holidayById(useSyncExternalStore(watchDress, worn, () => null));

const today = () => (kept(forever, KEEP.off) ? null : holidayOn(mongoliaDateKey(), kept(forever, KEEP.birthday)));

/** Looks at the calendar again, for a page that stays open over midnight */
export function dress() {
  const id = trying() ?? today();
  if (id === worn()) return;
  if (id) document.documentElement.dataset.holiday = id;
  else delete document.documentElement.dataset.holiday;
}

/** Somebody looks at the dress of another day. It ends with the visit. */
export const trying = (): HolidayId | null => holidayById(kept(visit, KEEP.trying))?.id ?? null;
export function tryOn(id: HolidayId | null) {
  keep(visit, KEEP.trying, id === today() ? null : id);
  dress();
}
export const useTrying = () => holidayById(useSyncExternalStore(watchDress, trying, () => null));

const deciders = new Set<() => void>();
/** May the app dress up by itself? */
export const useDecorated = () =>
  useSyncExternalStore(
    (changed) => {
      deciders.add(changed);
      return () => void deciders.delete(changed);
    },
    () => !kept(forever, KEEP.off),
    () => true,
  );
export function setDecorated(on: boolean) {
  keep(forever, KEEP.off, on ? null : "1");
  keep(visit, KEEP.trying, null);
  dress();
  deciders.forEach((changed) => changed());
}

/** The "MM-DD" of the person at this device, so the head script knows it the next time. It never leaves the device. */
export function rememberBirthday(day: string | null) {
  if (kept(forever, KEEP.birthday) === day) return;
  keep(forever, KEEP.birthday, day);
  dress();
}
