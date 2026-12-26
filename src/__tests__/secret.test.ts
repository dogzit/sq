import { describe, expect, it } from "vitest";
import { notificationHref } from "@/lib/notification-links";
import { drawFriends } from "@/lib/secret";
import { DEEDS, DEEDS_EACH, MAX_DAYS, MIN_DAYS, PARCELS, dayOptions, daysBetween, deedsFor, outAt, shiftDay } from "@/lib/secret-content";
import { dayName, weekday } from "@/lib/time-words";

const everybody = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const anyone = () => true;

/** Everybody gives once and gets once, never themselves, and only where it fits. */
function check(ids: string[], friends: Map<string, string> | null, fits: (a: string, b: string) => boolean = anyone) {
  expect(friends).not.toBeNull();
  expect([...friends!.keys()].sort()).toEqual([...ids].sort());
  expect([...friends!.values()].sort()).toEqual([...ids].sort());
  for (const [giver, friend] of friends!) {
    expect(giver).not.toBe(friend);
    expect(fits(giver, friend)).toBe(true);
  }
}

describe("the draw of secret friends", () => {
  it("makes one ring, so that no two have each other", () => {
    for (const n of [3, 4, 10, 45]) {
      const ids = everybody(n);
      const friends = drawFriends(ids, anyone);
      check(ids, friends);
      let at = ids[0];
      const walked = new Set<string>();
      while (!walked.has(at)) {
        walked.add(at);
        at = friends!.get(at)!;
      }
      expect(walked.size).toBe(n);
    }
  });

  it("gives everybody the same chance of everybody", () => {
    const ids = everybody(4);
    const seen = new Map<string, number>();
    for (let i = 0; i < 3000; i++) {
      const friend = drawFriends(ids, anyone)!.get("p0")!;
      seen.set(friend, (seen.get(friend) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual(["p1", "p2", "p3"]);
    for (const count of seen.values()) expect(Math.abs(count - 1000)).toBeLessThan(200);
  });

  it("keeps groups that must not mix apart, also when a ring is impossible", () => {
    const ids = everybody(7);
    // Two adults and five minors
    const adult = (id: string) => id === "p0" || id === "p1";
    const fits = (a: string, b: string) => adult(a) === adult(b);
    for (let i = 0; i < 50; i++) check(ids, drawFriends(ids, fits), fits);
  });

  it("finds the only way there is, and says no when there is none", () => {
    // p0 fits p1 only, and p1 has to get one of the others
    const only = (a: string, b: string) => (a === "p0" ? b === "p1" : b !== "p0" || a === "p3");
    for (let i = 0; i < 50; i++) {
      const friends = drawFriends(everybody(4), only);
      check(everybody(4), friends, only);
      expect(friends!.get("p3")).toBe("p0");
    }
    // Among three, two who cannot have each other leave the third with both
    const blocked = (a: string, b: string) => !(["p0", "p1"].includes(a) && ["p0", "p1"].includes(b));
    expect(drawFriends(everybody(3), blocked)).toBeNull();
    expect(drawFriends(["p0"], anyone)).toBeNull();
  });
});

describe("what a secret friend can do", () => {
  it("gives everybody three deeds that stay the same, and two of them work from far away", () => {
    for (let month = 1; month <= 12; month++) {
      for (const player of everybody(30)) {
        const deeds = deedsFor("game", player, month);
        expect(deeds).toEqual(deedsFor("game", player, month));
        expect(new Set(deeds.map((d) => d.id)).size).toBe(DEEDS_EACH);
        expect(deeds.filter((d) => d.apart).length).toBeGreaterThanOrEqual(2);
        expect(deeds.every((d) => !d.months || d.months.includes(month))).toBe(true);
      }
    }
  });

  it("does not hand out the same three to everybody", () => {
    expect(new Set(everybody(40).map((p) => deedsFor("game", p, 12).map((d) => d.id).join())).size).toBeGreaterThan(20);
    const given = new Set(everybody(200).flatMap((p) => deedsFor("game", p, 12).map((d) => d.id)));
    expect(given.size).toBe(DEEDS.length);
  });

  it("has a name of its own for everything, with whole sentences", () => {
    for (const list of [DEEDS, PARCELS]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
      expect(new Set(list.map((x) => x.emoji)).size).toBe(list.length);
    }
    for (const d of DEEDS) expect(d.tip).toMatch(/[.!?]$/);
    for (const p of PARCELS) expect(p.words).toMatch(/[.!?]$/);
  });
});

describe("the day on which it comes out", () => {
  it("offers the next holiday when it is near", () => {
    expect(dayOptions("2026-12-27")).toEqual([
      { day: "2026-12-30", left: 3, holiday: null },
      { day: "2026-12-31", left: 4, holiday: "Шинэ жил" },
      { day: "2027-01-03", left: 7, holiday: null },
      { day: "2027-01-10", left: 14, holiday: null },
    ]);
    // Calendars do not agree on Tsagaan Sar, so nobody is promised that evening
    expect(dayOptions("2027-01-25").map((o) => o.holiday).filter(Boolean)).toEqual(["Валентин"]);
    // Tomorrow is too soon
    expect(dayOptions("2026-12-30").every((o) => o.holiday !== "Шинэ жил")).toBe(true);
  });

  it("always offers different days that the server takes", () => {
    for (let i = 0; i < 730; i++) {
      const today = shiftDay("2026-12-27", i);
      const options = dayOptions(today);
      expect(options.length).toBeGreaterThanOrEqual(3);
      expect(new Set(options.map((o) => o.day)).size).toBe(options.length);
      for (const { day, left } of options) {
        expect(daysBetween(today, day)).toBe(left);
        expect(left).toBeGreaterThanOrEqual(MIN_DAYS);
        expect(left).toBeLessThanOrEqual(MAX_DAYS);
      }
    }
  });

  it("is at eight in the evening in Mongolia", () => {
    expect(outAt("2026-12-31").toISOString()).toBe("2026-12-31T12:00:00.000Z");
    expect(dayName("2026-12-31")).toBe("12-р сарын 31");
    expect(weekday("2026-12-31")).toBe("Пүрэв");
  });

  it("opens the page of the team from every message", () => {
    for (const type of ["start", "drawn", "deed", "parcel", "soon", "shown", "thanks", "off"]) expect(notificationHref(`secret_${type}`, { lobbyId: "x" })).toBe("/secret?team=x");
  });
});
