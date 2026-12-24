// Where a player lives, as far as the app needs to know it. Safe for client and server.
// The weather, the daily quests, the ideas for a date and the start of the map go by the town.

export interface Town {
  id: string;
  name: string;
  /** People say the aimag, the forecast is for its centre */
  aimag?: string;
  /** Position of the centre: GeoNames, CC BY 4.0. Never the position of a player. */
  at: readonly [number, number];
  /** City buses that go often enough to build a quest on */
  buses?: true;
}

export const CAPITAL: Town = { id: "ulaanbaatar", name: "Улаанбаатар", at: [47.92, 106.92], buses: true };

/** The capital, then the centres of the 21 aimags in the order of the Mongolian alphabet. */
export const TOWNS: Town[] = [
  CAPITAL,
  { id: "tsetserleg", name: "Цэцэрлэг", aimag: "Архангай", at: [47.48, 101.45] },
  { id: "ulgii", name: "Өлгий", aimag: "Баян-Өлгий", at: [48.97, 89.96] },
  { id: "bayankhongor", name: "Баянхонгор", aimag: "Баянхонгор", at: [46.19, 100.72] },
  { id: "bulgan", name: "Булган", aimag: "Булган", at: [48.81, 103.53] },
  { id: "altai", name: "Алтай", aimag: "Говь-Алтай", at: [46.37, 96.26] },
  { id: "choir", name: "Чойр", aimag: "Говьсүмбэр", at: [46.36, 108.36] },
  { id: "darkhan", name: "Дархан", aimag: "Дархан-Уул", at: [49.49, 105.92], buses: true },
  { id: "sainshand", name: "Сайншанд", aimag: "Дорноговь", at: [44.88, 110.12] },
  { id: "choibalsan", name: "Чойбалсан", aimag: "Дорнод", at: [48.07, 114.53] },
  { id: "mandalgovi", name: "Мандалговь", aimag: "Дундговь", at: [45.76, 106.27] },
  { id: "uliastai", name: "Улиастай", aimag: "Завхан", at: [47.74, 96.84] },
  { id: "erdenet", name: "Эрдэнэт", aimag: "Орхон", at: [49.03, 104.08], buses: true },
  { id: "arvaikheer", name: "Арвайхээр", aimag: "Өвөрхангай", at: [46.26, 102.78] },
  { id: "dalanzadgad", name: "Даланзадгад", aimag: "Өмнөговь", at: [43.57, 104.43] },
  { id: "baruun-urt", name: "Баруун-Урт", aimag: "Сүхбаатар", at: [46.68, 113.28] },
  { id: "sukhbaatar", name: "Сүхбаатар", aimag: "Сэлэнгэ", at: [50.23, 106.21] },
  { id: "zuunmod", name: "Зуунмод", aimag: "Төв", at: [47.71, 106.95] },
  { id: "ulaangom", name: "Улаангом", aimag: "Увс", at: [49.98, 92.07] },
  { id: "khovd", name: "Ховд", aimag: "Ховд", at: [48.01, 91.64] },
  { id: "murun", name: "Мөрөн", aimag: "Хөвсгөл", at: [49.63, 100.16] },
  { id: "chinggis", name: "Чингис хот", aimag: "Хэнтий", at: [47.32, 110.66] },
];

const BY_ID = new Map(TOWNS.map((t) => [t.id, t]));
export const isTown = (id: unknown): id is string => typeof id === "string" && BY_ID.has(id);
/** Who never chose one lives in the capital, as far as the app knows. */
export const townOf = (id?: string | null): Town => BY_ID.get(id ?? "") ?? CAPITAL;
export const townLabel = (t: Town): string => (!t.aimag ? t.name : t.aimag === t.name ? `${t.aimag} аймаг` : `${t.aimag} (${t.name})`);

/** The towns of a group, the one with the most people first. Who never chose one is taken to live where the others do. */
export function townsOf(people: (string | null)[]): Town[] {
  const count = new Map<Town, number>();
  for (const id of people.filter(isTown)) count.set(townOf(id), (count.get(townOf(id)) ?? 0) + 1);
  return count.size ? [...count].sort((a, b) => b[1] - a[1]).map(([town]) => town) : [CAPITAL];
}
