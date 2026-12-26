import { useSyncExternalStore } from "react";
import { mongoliaDateKey } from "@/lib/mongolia-time";

/** The snowman of the person at this device: how many of its four steps are done, and what it wears. It never leaves the device. */
export interface MySnowman {
  step: number;
  hat: number;
  scarf: number;
}

const KEY = "holiday-snowman";
const NONE: MySnowman = { step: 0, hat: 0, scarf: 0 };
let mine: MySnowman | undefined;
const watchers = new Set<() => void>();

/** The one of last winter has melted */
const winter = () => {
  const [year, month] = mongoliaDateKey().split("-").map(Number);
  return month > 6 ? year + 1 : year;
};

function read(): MySnowman {
  if (mine) return mine;
  mine = NONE;
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (kept?.winter === winter()) mine = { step: Number(kept.step) || 0, hat: Number(kept.hat) || 0, scarf: Number(kept.scarf) || 0 };
  } catch {
    // Nothing is kept, so a new one begins
  }
  return mine;
}

export function changeSnowman(change: Partial<MySnowman>) {
  mine = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...mine, winter: winter() }));
  } catch {
    // A private window may refuse. Then he lives as long as the page.
  }
  watchers.forEach((changed) => changed());
}

const watch = (changed: () => void) => {
  watchers.add(changed);
  return () => void watchers.delete(changed);
};

export const useSnowman = () => useSyncExternalStore(watch, read, () => NONE);
