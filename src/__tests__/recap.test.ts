import { describe, expect, it } from "vitest";
import { mongoliaMonthKey, monthBounds, shiftMonth } from "@/lib/mongolia-time";
import { monthName, timeWords, weekDays } from "@/lib/time-words";

describe("months of Mongolia", () => {
  it("begin at midnight in Ulaanbaatar", () => {
    expect(mongoliaMonthKey(new Date("2026-12-31T15:59:59Z"))).toBe("2026-12");
    expect(mongoliaMonthKey(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01");
    expect(monthBounds("2026-12")).toEqual({ start: new Date("2026-11-30T16:00:00Z"), end: new Date("2026-12-31T16:00:00Z") });
  });

  it("follow each other over the end of a year", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-03", -14)).toBe("2025-01");
  });
});

describe("words on a card", () => {
  it("say minutes under an hour, and half hours above it", () => {
    expect(timeWords(45)).toEqual({ value: "45", unit: "минут" });
    expect(timeWords(60)).toEqual({ value: "1", unit: "цаг" });
    expect(timeWords(85)).toEqual({ value: "1.5", unit: "цаг" });
    expect(timeWords(870)).toEqual({ value: "14.5", unit: "цаг" });
  });

  it("name the days of a week and a month", () => {
    expect(weekDays("2026-12-28")).toBe("12.28 - 01.03");
    expect(monthName("2027-01")).toBe("1-р сар");
  });
});
