import type { Pillar } from "@/lib/pillars";

// What the small toys of the help page show. Safe for client and server.
// Quests, rewards and days are copies, so that the page stays light: `guide.test.ts` compares them with the pool and with the rules.

export interface ToyQuest {
  /** As in the pool, with the picture in front */
  title: string;
  xp: number;
  pillar?: Pillar;
}

/** One card for every pillar */
export const CARDS: (ToyQuest & { pillar: Pillar })[] = [
  { title: "🧦 Оймсон хоккей", pillar: "MOVE", xp: 71 },
  { title: "🗼 Цаасан цамхаг", pillar: "CREATE", xp: 77 },
  { title: "👋 Шинэ танил", pillar: "CONNECT", xp: 71 },
  { title: "📓 Тасалсан хичээл", pillar: "KIND", xp: 74 },
  { title: "🏺 Гэрийн музей", pillar: "EXPLORE", xp: 38 },
];

/** The same morning in three kinds of weather */
export const WEATHER = [
  { sky: "snow", hour: "dusk", degrees: "-25°", title: "🧦 Оймсон хоккей", outdoor: false, words: "Чихэр хорсохоор хүйтэн. Гэртээ «Оймсон хоккей» тогло: оймс бол бөмбөг, шүүр бол цохиур." },
  { sky: "rain", hour: "dawn", degrees: "+9°", title: "🗼 Цаасан цамхаг", outdoor: false, words: "Бороотой. Гэртээ «Цаасан цамхаг» барь: зөвхөн цаас, скоч. Өөрөө зогсох ёстой." },
  { sky: "clear", hour: "day", degrees: "+24°", title: "🪁 Цаасан шувуу", outdoor: true, words: "Гадаа гоё байна. «Цаасан шувуу» хий: уут, утас, хоёр саваа. Тэгээд хөөргө!" },
] as const;

/** A boss of a small team, and the quests that bring it down. The fifth one leaves a little, for the smallest quest. */
export const BOSS_HP = 600;
export const HITS: ToyQuest[] = [
  { title: "📵 Утасгүй хоол", xp: 45 },
  { title: "🎤 Багийн сүлд дуу", xp: 77 },
  { title: "🤸 Багийн 100", xp: 134 },
  { title: "🎁 Өмсөхөө больсон", xp: 160 },
  { title: "🏔️ Оргилын зураг", xp: 180 },
  { title: "🏺 Гэрийн музей", xp: 38 },
];

/** Coins of the gift of the day, for the first seven days in a row */
export const GIFTS = [15, 20, 25, 30, 35, 40, 95];

/** The animal of a couple on the days on which it changes */
export const PET = [
  { days: 0, next: "1 дэх өдөр", words: "Өндөг. Хоёулаа нэг өдөр ямар нэг юм илгээхэд дотроос нь хэн нэгэн гарна." },
  { days: 1, next: "7 дахь өдөр", words: "Гарлаа! Одоохондоо хальснаасаа салж амжаагүй байна." },
  { days: 7, next: "21 дэх өдөр", words: "Ороолттой боллоо. Нэг өдөр алгасвал унтана, хэзээ ч үхэхгүй." },
  { days: 21, next: "50 дахь өдөр", words: "Малгайтай боллоо. Та хоёрыг харах болгондоо баярлана." },
  { days: 50, next: "Эхнээс нь", words: "Титэмтэй! 50 өдөр хамт байна гэдэг жинхэнэ амжилт." },
];

/** The four sides of an ankle bone */
export const SHAGAI = ["Морь", "Тэмээ", "Хонь", "Ямаа"] as const;
const MANY = [
  "Морь олон. Гэртээ суух өдөр биш бололтой.",
  "Тэмээ олон. Яарах хэрэггүй, удаан яваад ч хүрнэ.",
  "Хонь олон. Тайван, дулаахан өдөр байх нь.",
  "Ямаа олон. Хэн нэгэн шоглоом бодож байна. Магадгүй чи.",
];
const COUNT = ["", "", "хоёр ", "гурван ", "дөрвөн "];

/** What four thrown bones say. «Дөрвөн бэрх», four different sides, is the luckiest throw of the real game too. */
export function readShagai(sides: number[]): { name: string; words: string; best: boolean } {
  const counts = SHAGAI.map((_, side) => sides.filter((s) => s === side).length);
  const most = Math.max(...counts);
  if (most === 1) return { name: "Дөрвөн бэрх!", words: "Дөрвөн өөр тал. Үүнээс азтай хаялт байхгүй.", best: true };
  const name = SHAGAI.map((animal, side) => ({ n: counts[side], animal }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => `${COUNT[x.n] ?? ""}${x.animal.toLowerCase()}`)
    .join(", ");
  return { name: name[0].toUpperCase() + name.slice(1), words: most === 4 ? "Дөрвүүлээ адилхан! Ийм юм бараг болдоггүй." : MANY[counts.indexOf(most)], best: false };
}
