import { describe, expect, it } from "vitest";
import { factsOf } from "@/lib/certificate";
import { CERT_TEXT, certDay, hoursOf } from "@/lib/certificate-rules";

const quest = (at: string, more: object = {}) => ({ at: new Date(at), minutes: 30, pillar: "KIND" as string | null, approvals: 2, ...more });

describe("the certificate of a season", () => {
  it("adds up what was done, with the days of Mongolia", () => {
    // 15:30 and 16:30 in London time are two different days here
    const facts = factsOf([quest("2027-01-10T16:30:00Z"), quest("2027-01-10T15:30:00Z", { pillar: "MOVE", minutes: 45 }), quest("2027-01-10T02:00:00Z", { approvals: 0 })]);
    expect(facts).toEqual({
      quests: 3, minutes: 105, days: 2, approvals: 4, rough: false,
      pillars: { KIND: [2, 60], MOVE: [1, 45] },
      firstAt: "2027-01-10T02:00:00.000Z", lastAt: "2027-01-10T16:30:00.000Z",
    });
  });

  it("says what it does not know", () => {
    const facts = factsOf([quest("2026-06-05T17:52:00Z", { pillar: null, minutes: 20, approvals: 1 })]);
    expect(facts).toMatchObject({ rough: true, pillars: {} });
    for (const lang of ["mn", "en"] as const) {
      const { small } = CERT_TEXT[lang];
      expect(small(facts)).toContain("20");
      expect(small({ ...facts, rough: false })).not.toContain("20");
      expect(small({ ...facts, rough: false, approvals: 0 })).not.toMatch(/\d/);
    }
    expect(CERT_TEXT.en.small(facts)).toContain("approved them 1 time.");
    expect([hoursOf(20), hoursOf(75), hoursOf(600)]).toEqual(["0.5", "1.5", "10"]);
    // 17:52 in London is the next day here
    expect([certDay(facts.firstAt, "mn"), certDay(facts.firstAt, "en")]).toEqual(["2026.06.06", "6 Jun 2026"]);
  });
});
