import { mongoliaDateKey } from "@/lib/mongolia-time";

/**
 * School breaks and moving holidays, first and last day. The ministry sets the breaks anew every
 * summer and Tsagaan Sar moves, so add the next school year in August.
 * 2026-2027: breaks of the schools in Ulaanbaatar, https://ikon.mn/n/3q01
 */
const FREE: [string, string][] = [
  ["2026-12-28", "2027-01-17"],
  ["2027-02-06", "2027-02-09"], // Tsagaan Sar
  ["2027-03-22", "2027-03-28"],
  ["2027-06-16", "2027-08-31"],
];
/** Public holidays that fall on the same date every year */
const HOLIDAYS = new Set(["01-01", "03-08", "06-01", "07-11", "07-12", "07-13", "07-14", "07-15", "11-26", "12-29"]);

/** A day without school, when people may sleep in. */
export function isFreeDay(now = new Date()): boolean {
  const day = mongoliaDateKey(now);
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6 || HOLIDAYS.has(day.slice(5)) || FREE.some(([first, last]) => day >= first && day <= last);
}
