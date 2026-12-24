// The game day follows Mongolia (UTC+8, no DST), whatever timezone the server uses.
const OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar day in Mongolia as "YYYY-MM-DD". */
export function mongoliaDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** The day before a "YYYY-MM-DD" key. */
export function previousDateKey(key: string): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

/** Last millisecond of the Mongolian day that contains `date`. */
export function mongoliaEndOfDay(date: Date = new Date()): Date {
  const start = Date.parse(`${mongoliaDateKey(date)}T00:00:00Z`) - OFFSET_MS;
  return new Date(start + DAY_MS - 1);
}

/** First millisecond of the Mongolian day that contains `date`. */
export function mongoliaStartOfDay(date: Date = new Date()): Date {
  return new Date(Date.parse(`${mongoliaDateKey(date)}T00:00:00Z`) - OFFSET_MS);
}

/** Whole years between a birth date and today in Mongolia. */
export function ageFromBirthDate(birthDate: Date | null | undefined, now: Date = new Date()): number | null {
  if (!birthDate || isNaN(birthDate.getTime())) return null;
  const [y, m, d] = mongoliaDateKey(now).split("-").map(Number);
  let age = y - birthDate.getUTCFullYear();
  const month = birthDate.getUTCMonth() + 1;
  if (m < month || (m === month && d < birthDate.getUTCDate())) age--;
  return age >= 0 ? age : null;
}

/** Is this "YYYY-MM-DD" the user's birthday? 29 February falls on the 28th in other years. */
export function isBirthdayOn(birthDate: Date, dateKey: string): boolean {
  const [y, m, d] = dateKey.split("-").map(Number);
  const month = birthDate.getUTCMonth() + 1;
  const day = birthDate.getUTCDate();
  if (month === m && day === d) return true;
  const leapYear = new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
  return month === 2 && day === 29 && !leapYear && m === 2 && d === 28;
}

/** Monday of the Mongolian week that contains `date`, as "YYYY-MM-DD". */
export function mongoliaWeekKey(date: Date = new Date()): string {
  const day = Date.parse(`${mongoliaDateKey(date)}T00:00:00Z`);
  const sinceMonday = (new Date(day).getUTCDay() + 6) % 7;
  return new Date(day - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** Calendar month in Mongolia as "YYYY-MM". */
export const mongoliaMonthKey = (date: Date = new Date()): string => mongoliaDateKey(date).slice(0, 7);

/** The month `by` months later (or earlier, when negative). */
export function shiftMonth(monthKey: string, by: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** First moment of the month, and of the month after it. */
export function monthBounds(monthKey: string): { start: Date; end: Date } {
  const at = (key: string) => new Date(Date.parse(`${key}-01T00:00:00Z`) - OFFSET_MS);
  return { start: at(monthKey), end: at(shiftMonth(monthKey, 1)) };
}

/** First moment of the week, and of the week after it. */
export function weekBounds(weekKey: string): { start: Date; end: Date } {
  const start = Date.parse(`${weekKey}T00:00:00Z`) - OFFSET_MS;
  return { start: new Date(start), end: new Date(start + 7 * DAY_MS) };
}
