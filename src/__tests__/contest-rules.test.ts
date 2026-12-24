import { describe, expect, it } from "vitest";
import { contestDays, healthOfFour, lastDayOf, maxHpOf, showScore } from "@/lib/contest-rules";

describe("a contest of classes", () => {
  it("lasts whole weeks, also over the end of a year", () => {
    expect(lastDayOf("2027-01-18", 2)).toBe("2027-01-31");
    const days = contestDays({ first: "2026-12-28", last: lastDayOf("2026-12-28", 1) });
    expect(days).toHaveLength(7);
    expect([days[0], days[4], days[6]]).toEqual(["2026-12-28", "2027-01-01", "2027-01-03"]);
  });

  it("lets the four bosses fall one after the other", () => {
    expect(healthOfFour(400, 400)).toEqual([1, 1, 1, 1]);
    expect(healthOfFour(350, 400)).toEqual([0.5, 1, 1, 1]);
    expect(healthOfFour(300, 400)).toEqual([0, 1, 1, 1]);
    expect(healthOfFour(1, 400).filter((h) => h > 0)).toHaveLength(1);
    expect(healthOfFour(0, 400)).toEqual([0, 0, 0, 0]);
    // Nobody is in it yet
    expect(healthOfFour(0, 0)).toEqual([1, 1, 1, 1]);
  });

  it("asks for a quarter of all possible hits, and never rounds a score up", () => {
    expect(maxHpOf(40, 14)).toBe(14_000);
    expect(maxHpOf(41, 14)).toBe(14_400);
    expect(showScore(4.99)).toBe("4.9");
    expect(showScore(0.3)).toBe("0.3");
    expect(showScore(4.456, 2)).toBe("4.45");
  });
});
