import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isFestive } from "@/lib/events";
import { birthdayKey, comingHolidays, HOLIDAY_SCRIPT, holidayOn, HOLIDAYS, KEEP, nextDay, SEASONS, whenIs, type HolidayId } from "@/lib/holidays";

const DAY = 86_400_000;
const daysOf = (first: string, last: string) => Array.from({ length: (Date.parse(last) - Date.parse(first)) / DAY + 1 }, (_, i) => new Date(Date.parse(first) + i * DAY).toISOString().slice(0, 10));

describe("holidays", () => {
  it("has everything that a holiday needs", () => {
    expect(new Set(HOLIDAYS.map((h) => h.id)).size).toBe(HOLIDAYS.length);
    for (const h of HOLIDAYS) {
      if (h.id !== "birthday") expect(SEASONS.some(([id]) => id === h.id)).toBe(true);
      expect(h.wish.length).toBeLessThanOrEqual(30);
      expect(h.says.length).toBeGreaterThanOrEqual(3);
      expect(h.wishes).toHaveLength(3);
      for (const w of h.wishes) expect(w.length).toBeLessThanOrEqual(100);
      for (const s of h.says) expect(s.length).toBeLessThanOrEqual(80);
      for (const text of [h.name, h.wish, h.friend, h.idea, ...h.says, ...h.wishes]) expect(text).not.toMatch(/[–—]|[a-z]/i);
    }
  });

  it("dresses the app for the right days", () => {
    const on = (...days: string[]) => days.map((d) => holidayOn(d));
    expect(on("2026-12-14", "2026-12-15", "2026-12-31", "2027-01-07", "2027-01-08")).toEqual([null, "newyear", "newyear", "newyear", null]);
    expect(on("2027-01-31", "2027-02-01", "2027-02-10", "2027-02-11", "2027-02-14", "2027-02-15")).toEqual([null, "tsagaansar", "tsagaansar", "heart", "heart", null]);
    expect(on("2027-03-08", "2027-03-18", "2027-04-01", "2027-06-01", "2027-07-11", "2027-08-25", "2027-09-01", "2027-10-31", "2027-11-26")).toEqual(["women", "men", "laugh", "children", "naadam", "youth", "school", "halloween", "pride"]);
    // The moon can come right on top of another day
    expect(on("2029-02-14")).toEqual(["tsagaansar"]);
    expect(holidayOn("2027-05-04", "05-04")).toBe("birthday");
    expect(holidayOn("2026-12-31", "12-31")).toBe("birthday");
  });

  it("knows the same New Year as the city", () => {
    for (const day of daysOf("2026-11-01", "2027-02-20")) expect(holidayOn(day) === "newyear").toBe(isFestive(new Date(`${day}T12:00:00+08:00`)));
  });

  it("counts the days until each of them", () => {
    expect(nextDay("newyear", null, "2026-12-26")).toEqual({ date: "2026-12-31", left: 5, about: false });
    expect(nextDay("newyear", null, "2026-12-31")).toMatchObject({ left: 0 });
    expect(nextDay("naadam", null, "2026-12-26")).toMatchObject({ date: "2027-07-11", left: 197 });
    expect(nextDay("tsagaansar", null, "2026-12-26")).toMatchObject({ date: "2027-02-07", about: true });
    expect(nextDay("tsagaansar", null, "2035-01-01")).toBeNull();
    expect(nextDay("birthday", null, "2026-12-26")).toBeNull();
    expect(nextDay("birthday", "01-05", "2026-12-26")).toMatchObject({ date: "2027-01-05", left: 10 });
    // The day of a holiday lies in the days that are dressed for it
    for (const h of HOLIDAYS) {
      const next = nextDay(h.id, "05-04", "2027-01-08");
      if (next && !(h.id === "tsagaansar" && next.date > "2030-12-31")) expect(holidayOn(next.date, "05-04")).toBe(h.id);
    }
  });

  it("puts the nearest one first and says when it is", () => {
    const all = (today: string, birthday?: string) => comingHolidays(birthday, today);
    const when = (id: HolidayId, today: string, birthday?: string) => whenIs(all(today, birthday).find((c) => c.holiday.id === id)!);
    expect(all("2026-12-26", "03-03").map((c) => c.holiday.id)).toEqual([
      "newyear", "tsagaansar", "heart", "birthday", "women", "men", "laugh", "children", "naadam", "youth", "school", "halloween", "pride",
    ]);
    // The one that hangs now stays first, also after its day
    expect(all("2027-01-03")[0]).toMatchObject({ now: true, holiday: { id: "newyear" } });
    expect(all("2027-02-08")[0]).toMatchObject({ now: true, holiday: { id: "tsagaansar" } });
    expect(when("newyear", "2027-01-03")).toBe("Одоо");
    expect(when("newyear", "2026-12-26")).toBe("5 хоногийн дараа");
    expect(when("newyear", "2026-12-30")).toBe("Маргааш");
    expect(when("newyear", "2026-12-31")).toBe("Өнөөдөр");
    expect(when("naadam", "2026-12-26")).toBe("7-р сарын 11");
    expect(when("tsagaansar", "2026-12-26")).toBe("Ойролцоогоор 43 хоногийн дараа");
    // Without a date of birth nobody knows it, and it stands at the end
    expect(when("birthday", "2026-12-26")).toBeNull();
    expect(all("2026-12-26").at(-1)?.holiday.id).toBe("birthday");
  });

  it("keeps a birthday of the 29th of February", () => {
    expect(birthdayKey("2008-02-29T00:00:00.000Z", 2027)).toBe("02-28");
    expect(birthdayKey("2008-02-29T00:00:00.000Z", 2028)).toBe("02-29");
    expect(birthdayKey("2010-07-04")).toBe("07-04");
    expect(birthdayKey(null)).toBeNull();
    expect(birthdayKey("nothing")).toBeNull();
  });
});

describe("the script in the head", () => {
  const store = () => {
    const kept = new Map<string, string>();
    return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), clear: () => kept.clear() };
  };
  const [forever, visit] = [store(), store()];
  const run = (time: string) => {
    vi.setSystemTime(new Date(time));
    const dataset: Record<string, string> = {};
    new Function("localStorage", "sessionStorage", "document", HOLIDAY_SCRIPT)(forever, visit, { documentElement: { dataset } });
    return dataset.holiday ?? null;
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    forever.clear();
    visit.clear();
  });

  it("chooses the same as the app, on every day until 2031", () => {
    forever.setItem(KEEP.birthday, "05-04");
    for (const day of daysOf("2026-12-01", "2031-01-31")) {
      // The first and the last minute of the day in Mongolia
      expect([day, run(`${day}T00:00:30+08:00`), run(`${day}T23:59:30+08:00`)]).toEqual([day, holidayOn(day, "05-04"), holidayOn(day, "05-04")]);
    }
  });

  it("wears nothing when somebody does not want it, and another dress on request", () => {
    forever.setItem(KEEP.off, "1");
    expect(run("2026-12-31T12:00:00+08:00")).toBeNull();
    visit.setItem(KEEP.trying, "naadam");
    expect(run("2026-12-31T12:00:00+08:00")).toBe("naadam");
  });
});
