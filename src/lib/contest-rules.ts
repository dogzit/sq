import { SHOP_ITEMS, type CatalogItem } from "@/lib/shop-catalog";

// Some weeks in which classes beat one boss together, and see which of them is the most awake.
// Safe for client and server.
//
// - A student hits the boss once a day, with the first quest of the class that is approved that day.
//   One busy student cannot carry a class, and nobody has to do more than one quest a day.
// - The sides are the schools. When all the classes come from one school, every class is a side.
// - Sides are compared by hits per student. A small class counts as SMALL_CLASS students, so a teacher
//   who brings everybody does not lose to one who brings the five keenest.
// - Only students who were there when it began count. Those whom a teacher sends away afterwards stay
//   in the number of students.
// - Only names of classes and schools are shown, never the name of a student.

/** What one hit takes from the boss */
export const HIT = 100;
export const SMALL_CLASS = 20;
/** The boss falls when this share of all possible hits was made */
const TO_BEAT = 0.25;
/** Hits that a student needs for a prize */
export const HITS_FOR_PRIZE = 3;
export const MIN_CLASSES = 2;
export const MAX_WEEKS = 4;
/** How long the result can be read on /contest. The first page lets go of it sooner. */
export const SHOWN_DAYS = 14;

/** `title` for everybody who helped to beat the boss, `frame` for the side that won. Items of shop-catalog.ts that nobody can buy. */
export const PRIZES = { title: "Босс унагагч", frame: "champion" } as const;
export const prizeItem = (kind: keyof typeof PRIZES): CatalogItem => SHOP_ITEMS.find((i) => i.value === PRIZES[kind])!;

export interface ContestDates {
  first: string;
  last: string;
}
/** "counting" is the night after the last day, when the last votes close. */
export type ContestPhase = "soon" | "live" | "counting" | "done";

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (key: string) => Date.parse(`${key}T00:00:00Z`) / DAY_MS;

/** Every day of the contest as "yyyy-mm-dd" */
export const contestDays = ({ first, last }: ContestDates): string[] =>
  Array.from({ length: dayNumber(last) - dayNumber(first) + 1 }, (_, i) => new Date((dayNumber(first) + i) * DAY_MS).toISOString().slice(0, 10));

export const lastDayOf = (first: string, weeks: number) => new Date((dayNumber(first) + weeks * 7 - 1) * DAY_MS).toISOString().slice(0, 10);

export const maxHpOf = (students: number, days: number) => HIT * Math.ceil(students * days * TO_BEAT);

/** The four weekly bosses stand together. They share one life, and each of them falls with a quarter of it. */
export function healthOfFour(hp: number, maxHp: number): number[] {
  const quarter = maxHp / 4;
  return [3, 2, 1, 0].map((below) => (quarter > 0 ? Math.max(0, Math.min(1, (hp - below * quarter) / quarter)) : 1));
}

/** Hits per student, the way the table shows it */
export const showScore = (score: number, digits = 1) => (Math.floor(score * 10 ** digits + 1e-9) / 10 ** digits).toFixed(digits);
