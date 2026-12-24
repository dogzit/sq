import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CityOfLights, { MINE } from "@/components/city/CityOfLights";
import { CITY_GOAL, CITY_SIZE, CITY_STEPS, CITY_WINDOWS, cityPrize, nextCityStep, WINDOW } from "@/lib/city-rules";

describe("the city of lights", () => {
  it("has exactly as many windows as the goal, and none lies on another", () => {
    expect(CITY_WINDOWS).toHaveLength(CITY_GOAL);
    const byPlace = [...CITY_WINDOWS].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const [i, w] of byPlace.entries()) {
      expect(w.x).toBeGreaterThan(0);
      expect(w.x + WINDOW.width).toBeLessThan(CITY_SIZE.width);
      expect(w.y + WINDOW.height).toBeLessThanOrEqual(CITY_SIZE.windowsEnd);
      const next = byPlace[i + 1];
      if (next?.y === w.y) expect(next.x - w.x).toBeGreaterThan(WINDOW.width);
    }
  });

  it("draws one lit window for every good deed, so the picture is the number", () => {
    const panes = (total: number, mine: number[] = []) => {
      const html = renderToStaticMarkup(createElement(CityOfLights, { total, mine, label: "x" }));
      const defs = html.slice(0, html.indexOf("</defs>"));
      const count = (paths: string[]) => paths.reduce((sum, d) => sum + d.split("M").length - 1, 0);
      const paths = [...defs.matchAll(/<path d="([^"]*)" fill="([^"]*)"/g)];
      return { others: count(paths.filter((p) => p[2] !== MINE).map((p) => p[1])), own: count(paths.filter((p) => p[2] === MINE).map((p) => p[1])) };
    };
    expect(panes(0)).toEqual({ others: 0, own: 0 });
    expect(panes(37)).toEqual({ others: 37, own: 0 });
    expect(panes(37, [3, 11, 36, 37])).toEqual({ others: 34, own: 3 });
    expect(panes(999)).toEqual({ others: 999, own: 0 });
  });

  it("climbs to the goal in steps, and every prize has a name", () => {
    expect(CITY_STEPS.map((s) => s.at)).toEqual([...CITY_STEPS.map((s) => s.at)].sort((a, b) => a - b));
    expect(CITY_STEPS.at(-1)!.at).toBe(CITY_GOAL);
    expect([0, 99, 100, 999, CITY_GOAL, 5000].map((n) => nextCityStep(n)?.at ?? null)).toEqual([100, 100, 250, CITY_GOAL, null, null]);
    expect(CITY_STEPS.flatMap((s) => (s.prize ? cityPrize(s.prize.value) : []))).toEqual(["«Гэрэл асаагч» цол", "«Гэрэлт хот» хүрээ"]);
  });
});
