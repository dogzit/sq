// How weeks, months and hours are written. Safe for client and server.

/** In the order of `getUTCDay()` */
export const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

/** "45 минут", "1.5 цаг", "12 цаг": never more exact than the estimate behind it */
export function timeWords(minutes: number): { value: string; unit: string } {
  if (minutes < 60) return { value: String(minutes), unit: "минут" };
  return { value: String(Math.round(minutes / 30) / 2), unit: "цаг" };
}

/** "12.21 - 12.27" for the week that begins on this Monday */
export const weekDays = (week: string) => {
  const day = (offset: number) => new Date(Date.parse(`${week}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(5, 10).replace("-", ".");
  return `${day(0)} - ${day(6)}`;
};

/** "12-р сар" for "2026-12" */
export const monthName = (month: string) => `${Number(month.slice(5))}-р сар`;

/** "12-р сарын 31" for "2026-12-31" */
export const dayName = (day: string) => `${Number(day.slice(5, 7))}-р сарын ${Number(day.slice(8))}`;
/** "Пүрэв" for "2026-12-31" */
export const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
