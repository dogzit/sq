import { describe, expect, it } from "vitest";
import { HEALTHS, HEALTH_DAYS, HEALTH_WORDS, healthOf } from "@/lib/team-health";

const now = new Date("2026-12-28T04:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const team = (more: object) => healthOf({ isActive: true, createdAt: daysAgo(30), members: 5, doers: 0, ...more }, now);

describe("the word for how a team is doing", () => {
  it("goes by how many of the members did something", () => {
    expect(team({ doers: 5 })).toBe("GOOD");
    expect(team({ doers: 3 })).toBe("GOOD");
    expect(team({ doers: 2 })).toBe("SOME");
    expect(team({ members: 4, doers: 2 })).toBe("GOOD");
    expect(team({ doers: 0 })).toBe("QUIET");
  });

  it("gives a new team its first days before it is called quiet", () => {
    expect(team({ createdAt: daysAgo(HEALTH_DAYS - 0.01) })).toBe("NEW");
    expect(team({ createdAt: daysAgo(HEALTH_DAYS) })).toBe("QUIET");
    expect(team({ createdAt: daysAgo(1), doers: 3 })).toBe("GOOD");
  });

  it("never praises somebody who is alone, and says when a team is closed", () => {
    expect(team({ members: 1, doers: 1 })).toBe("ALONE");
    expect(team({ isActive: false, members: 0 })).toBe("CLOSED");
  });

  it("has a name and a rule for every word", () => {
    for (const health of HEALTHS) expect(Object.values(HEALTH_WORDS[health]).every(Boolean)).toBe(true);
  });
});
