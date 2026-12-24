import { describe, expect, it } from "vitest";
import { keepGood } from "@/lib/ai-quest";
import { bossOfWeek } from "@/lib/bosses";
import { withoutDoubles } from "@/lib/event-quests";
import { eventBounds, eventWhen, EVENTS, isFestive, liveEvent, newYearNight, shownEvent } from "@/lib/events";
import { mongoliaDateKey, mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { PILLARS } from "@/lib/pillars";
import { isFreeDay } from "@/lib/school-days";

const ub = (time: string) => new Date(`${time}+08:00`);

describe("events", () => {
  it.each(EVENTS)("$id fills exactly one boss week", (e) => {
    expect(mongoliaWeekKey(ub(`${e.first}T12:00:00`))).toBe(e.first);
    expect(eventBounds(e)).toEqual(weekBounds(e.first));
    expect(mongoliaDateKey(new Date(eventBounds(e).end.getTime() - 1))).toBe(e.last);
    expect(EVENTS.filter((o) => o !== e && o.first <= e.last && o.last >= e.first)).toEqual([]);
  });

  it.each(EVENTS)("$id has one safe quest for every pillar", (e) => {
    expect(e.quests.map((q) => q.pillar).sort()).toEqual([...PILLARS].sort());
    expect(new Set(e.quests.map((q) => q.key)).size).toBe(e.quests.length);
    expect(keepGood(e.quests, { harsh: true })).toHaveLength(e.quests.length); // also at minus thirty
    for (const q of e.quests) {
      expect(q.title).toMatch(/^\p{Extended_Pictographic}/u);
      expect(q.title.length).toBeLessThanOrEqual(32);
      expect(q.description.length).toBeLessThanOrEqual(200);
      expect(q.description).toMatch(/зур[аг]|бичлэг/i);
    }
    for (const r of e.rewards) expect(r.need).toBeLessThanOrEqual(e.quests.length);
  });

  it("shows the New Year event a few days early and ends it on time", () => {
    const at = (time: string) => [shownEvent(ub(time))?.id ?? null, liveEvent(ub(time))?.id ?? null];
    expect(at("2026-12-22T23:59:00")).toEqual([null, null]);
    expect(at("2026-12-23T00:00:00")).toEqual(["newyear-2027", null]);
    expect(at("2026-12-28T00:00:00")).toEqual(["newyear-2027", "newyear-2027"]);
    expect(at("2027-01-03T23:59:00")).toEqual(["newyear-2027", "newyear-2027"]);
    expect(at("2027-01-04T00:00:00")).toEqual([null, null]);
    // Holidays: everybody has time for it
    expect(isFreeDay(ub("2026-12-28T10:00:00"))).toBe(true);
  });

  it("has one week for Tsagaan Sar and one for the heart, right after each other", () => {
    const at = (time: string) => [shownEvent(ub(time))?.id ?? null, liveEvent(ub(time))?.id ?? null];
    expect(at("2027-01-26T23:59:00")).toEqual([null, null]);
    expect(at("2027-01-27T00:00:00")).toEqual(["tsagaansar-2027", null]);
    expect(at("2027-02-07T23:59:00")).toEqual(["tsagaansar-2027", "tsagaansar-2027"]);
    expect(at("2027-02-08T00:00:00")).toEqual(["heart-2027", "heart-2027"]);
    expect(at("2027-02-15T00:00:00")).toEqual([null, null]);
    expect(["2027-01-25", "2027-02-01", "2027-02-08", "2027-02-15"].map((w) => !!bossOfWeek(w).special)).toEqual([false, true, true, false]);
    // Each event has a boss, a look and rewards of its own
    for (const of of [EVENTS.map((e) => e.boss.id), EVENTS.map((e) => e.look.row), EVENTS.map((e) => e.look.edge), EVENTS.flatMap((e) => e.rewards.map((r) => r.value))]) expect(new Set(of).size).toBe(of.length);
  });

  it("says how long it takes and how long it lasts", () => {
    const [e] = EVENTS;
    const said = (day: string) => eventWhen(e, ub(`${day}T18:00:00`));
    expect(["2026-12-24", "2026-12-27", "2026-12-28", "2027-01-02", "2027-01-03", "2027-01-04"].map(said)).toEqual([
      "4 хоногийн дараа эхэлнэ", "Маргааш эхэлнэ", "6 хоног үлдлээ", "Маргааш дуусна", "Өнөө шөнө дуусна", "Дууссан",
    ]);
  });

  it("sends people to each other at midnight of New Year, every year", () => {
    const at = (time: string) => newYearNight(ub(time));
    expect([at("2026-12-31T20:59:00"), at("2026-12-31T21:00:00"), at("2027-01-01T00:00:00"), at("2027-01-01T02:59:00"), at("2027-01-01T03:00:00")]).toEqual([null, "before", "after", "after", null]);
    expect(at("2030-12-31T23:30:00")).toBe("before");
    expect(["2026-12-14", "2026-12-15", "2027-01-07", "2027-01-08", "2027-07-01"].map((d) => isFestive(ub(`${d}T12:00:00`)))).toEqual([false, true, true, false, false]);
  });

  it("lists every quest of an event once, and never hides a photo or a vote", () => {
    const quest = (id: string, ideaId: string, mine = 0, votes = 0, eventId: string | null = "e") => ({ id, ideaId, eventId, submissions: Array(mine).fill({}), _count: { submissions: votes } });
    const list = [quest("a1", "x"), quest("b1", "x"), quest("a2", "y"), quest("b2", "y", 1), quest("a3", "z"), quest("b3", "z", 0, 2), quest("d1", "x", 0, 0, null), quest("d2", "x", 0, 0, null)];
    expect(withoutDoubles(list).map((q) => q.id)).toEqual(["a1", "b2", "a3", "b3", "d1", "d2"]);
  });
});
