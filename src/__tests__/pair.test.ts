import { describe, expect, it } from "vitest";
import { hasFrame } from "@/components/AvatarFrame";
import { agesFit, roughSpot } from "@/lib/pair";
import { DATE_IDEAS, PLACES, QUESTIONS, deckFor, kmBetween, kmText, milestoneOn, nextMilestone, pairFrameHalf, petStage, placeOf, questionFor } from "@/lib/pair-content";
import { FRAME_COLORS, SHOP_ITEMS } from "@/lib/shop-catalog";
import { splitLeadingEmoji } from "@/components/QuestCard";

const born = (day: string) => new Date(`${day}T00:00:00Z`);
const now = new Date("2026-12-24T04:00:00Z");

describe("who can be a pair", () => {
  it("allows two years and not a day more", () => {
    expect(agesFit(born("2010-05-01"), born("2012-05-01"), now)).toBe(true);
    expect(agesFit(born("2012-05-01"), born("2010-05-01"), now)).toBe(true);
    expect(agesFit(born("2010-05-01"), born("2012-05-02"), now)).toBe(false);
  });

  it("never puts an adult and a minor together, even a day apart", () => {
    expect(agesFit(born("2008-12-24"), born("2008-12-25"), now)).toBe(false);
    expect(agesFit(born("2008-12-24"), born("2008-12-01"), now)).toBe(true);
    expect(agesFit(born("2008-12-25"), born("2009-01-10"), now)).toBe(true);
  });

  it("needs both birth dates and thirteen years", () => {
    expect(agesFit(null, born("2010-01-01"), now)).toBe(false);
    expect(agesFit(born("2010-01-01"), null, now)).toBe(false);
    expect(agesFit(born("2012-12-25"), born("2013-12-25"), now)).toBe(false);
  });
});

describe("the ideas", () => {
  it("have an emoji, an own id and places that exist", () => {
    expect(new Set(DATE_IDEAS.map((i) => i.id)).size).toBe(DATE_IDEAS.length);
    for (const i of DATE_IDEAS) {
      expect(splitLeadingEmoji(i.title).emoji, i.id).toBeTruthy();
      expect(i.title.length, i.id).toBeLessThanOrEqual(40);
      for (const p of i.places ?? []) expect(PLACES[p], p).toBeTruthy();
    }
    for (const { name, at } of Object.values(PLACES)) expect(kmBetween(at, PLACES.square.at), name).toBeLessThan(15);
  });

  it("come in the same order for both, fit the month, and keep people warm", () => {
    const winter = deckFor("p1", [], { month: 1, harsh: false }).map((i) => i.id);
    expect(deckFor("p1", [], { month: 1, harsh: false }).map((i) => i.id)).toEqual(winter);
    expect(deckFor("p2", [], { month: 1, harsh: false }).map((i) => i.id)).not.toEqual(winter);
    expect(winter).toContain("sled");
    expect(winter).not.toContain("wild-flowers");
    const harsh = deckFor("p1", [winter[0]], { month: 1, harsh: true });
    expect(harsh.some((i) => i.long || i.id === winter[0])).toBe(false);
  });

  it("lie on top of the others in the week of Valentine, and are gone after it", () => {
    const on = (day: string) => deckFor("p1", [], { month: 2, day, harsh: false });
    const special = DATE_IDEAS.filter((i) => i.days);
    for (const day of ["02-08", "02-14"]) {
      expect(new Set(on(day).slice(0, special.length))).toEqual(new Set(special));
      expect(on(day)).toHaveLength(on("02-15").length + special.length);
    }
    for (const day of ["02-07", "02-15"]) expect(on(day).some((i) => i.days)).toBe(false);
  });

  it("asks every question once before one comes back", () => {
    const days = QUESTIONS.map((_, i) => new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10));
    expect(new Set(days.map((d) => questionFor("p1", d))).size).toBe(QUESTIONS.length);
  });

  it("knows how far a place is, and picks the nearest", () => {
    expect(Math.round(kmBetween(PLACES.square.at, PLACES.zaisan.at) * 10) / 10).toBe(3.9);
    expect(kmText(0.4)).toBe("1 км-ээс ойр");
    expect(kmText(3.21)).toBe("3.2 км");
    expect(kmText(1234.5)).toBe("1,235 км");
    const idea = DATE_IDEAS.find((i) => i.id === "colour-hunt")!;
    expect(placeOf(idea, PLACES.store.at)?.id).toBe("square");
    expect(placeOf(idea)?.km).toBeNull();
    expect(roughSpot(47.918812, 106.916891)).toBe("47.92,106.92");
  });
});

describe("days together", () => {
  it("celebrates years on the date itself", () => {
    expect(milestoneOn("2024-01-10", "2026-01-10")).toBe("2 жил");
    expect(milestoneOn("2024-01-10", "2026-01-09")).toBeNull();
    expect(milestoneOn("2024-02-29", "2025-02-28")).toBe("1 жил");
    expect(milestoneOn("2026-09-15", "2026-12-24")).toBe("100 хоног");
    expect(milestoneOn("2026-12-24", "2026-12-24")).toBeNull();
    expect(nextMilestone("2026-12-24", "2026-12-24")).toEqual({ name: "7 хоног", left: 7 });
    expect(nextMilestone("2026-01-10", "2026-12-24")).toEqual({ name: "1 жил", left: 17 });
  });

  it("grows the pet", () => {
    expect([0, 1, 6, 7, 21, 50, 900].map((d) => petStage(d).stage)).toEqual([0, 1, 1, 2, 3, 4, 4]);
    expect(petStage(50).next).toBeNull();
  });
});

it("draws both halves of every frame for two", () => {
  const frames = SHOP_ITEMS.filter((i) => i.value.startsWith("pair-"));
  expect(frames.length).toBe(3);
  for (const { value } of frames) {
    for (const side of ["asker", "partner"] as const) {
      expect(hasFrame(pairFrameHalf(value, side)), value).toBe(true);
      expect(FRAME_COLORS[pairFrameHalf(value, side)]).toBeTruthy();
    }
  }
});
