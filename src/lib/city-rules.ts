import { SHOP_ITEMS } from "@/lib/shop-catalog";

// One goal for everybody who plays: 1,000 good deeds. Safe for client and server.
//
// - The picture is Ulaanbaatar at night with exactly 1,000 dark windows. Every approved quest of the
//   direction "Тусал" (KIND) lights one of them, whoever did it and in whichever season.
// - At every step a whole landmark lights up. The first and the last step also bring something to wear.
// - Only numbers are shown. Nobody sees whose window is whose, except their own.

export const CITY_GOAL = 1000;

export type LandmarkId = "gers" | "tower" | "square" | "zaisan";

export interface CityStep {
  at: number;
  id: LandmarkId;
  mn: string;
  en: string;
  /** For everybody who lit at least `need` windows. `value` is an item of shop-catalog.ts that nobody can buy. */
  prize?: { value: string; need: number };
}

export const CITY_STEPS: CityStep[] = [
  { at: 100, id: "gers", mn: "Гэр хороолол", en: "The ger district", prize: { value: "Гэрэл асаагч", need: 1 } },
  { at: 250, id: "tower", mn: "Телевизийн цамхаг", en: "The TV tower" },
  { at: 500, id: "square", mn: "Сүхбаатарын талбай", en: "Sükhbaatar Square" },
  { at: CITY_GOAL, id: "zaisan", mn: "Зайсан толгой", en: "Zaisan Hill", prize: { value: "city-lights", need: 5 } },
];

/** The step that comes next, or null when the whole city is lit */
export const nextCityStep = (total: number) => CITY_STEPS.find((s) => total < s.at) ?? null;

/** The words for a prize: «Гэрэлт хот» хүрээ */
export function cityPrize(value: string): string {
  const item = SHOP_ITEMS.find((i) => i.value === value)!;
  return `«${item.name}» ${item.itemType === "TITLE" ? "цол" : "хүрээ"}`;
}

/** Size of the picture. All windows are above WINDOWS_END, so the things in the foreground cover none of them. */
export const CITY_SIZE = { width: 400, height: 226, ground: 203, windowsEnd: 177 } as const;
export const WINDOW = { width: 2.5, height: 3.3, stepX: 3.9, stepY: 4.9 } as const;

export interface Tower {
  x: number;
  /** Windows in every row, from the top down */
  rows: number[];
  cols: number;
  roof?: "mast" | "step" | "tank" | "sail";
}

const block = (x: number, cols: number, rows: number, roof?: Tower["roof"]): Tower => ({ x, cols, rows: Array(rows).fill(cols), roof });

/** The buildings from left to right */
export const TOWERS: Tower[] = [
  block(1, 4, 8),
  block(20, 5, 11, "tank"),
  block(43, 3, 15, "mast"),
  block(58, 6, 9, "step"),
  // The TV tower stands here
  block(95, 6, 10),
  block(121, 4, 17, "tank"),
  block(140, 5, 12, "step"),
  block(162, 3, 19, "mast"),
  block(177, 5, 13, "tank"),
  block(200, 7, 8),
  block(230, 4, 15, "step"),
  { x: 249, cols: 5, rows: [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5], roof: "sail" },
  block(272, 5, 13),
  block(295, 4, 18, "mast"),
  block(314, 6, 10, "tank"),
  block(340, 3, 12),
  block(355, 5, 8, "step"),
  block(378, 5, 8),
];

/** Steady pseudo-random numbers from 0 to 1, the same on the server and in the browser */
const steady = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** The left upper corner of every window, in the order in which they light up: all over the city, never one house after the other. */
export const CITY_WINDOWS: { x: number; y: number }[] = TOWERS.flatMap(({ x, rows }) =>
  rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, col) => ({
      x: Math.round((x + 1.6 + col * WINDOW.stepX) * 10) / 10,
      y: Math.round((CITY_SIZE.windowsEnd - (rows.length - row) * WINDOW.stepY) * 10) / 10,
    })),
  ),
)
  .map((w, i) => ({ w, order: steady(i + 1) }))
  .sort((a, b) => a.order - b.order)
  .map(({ w }) => w);
