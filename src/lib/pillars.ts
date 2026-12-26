export const PILLARS = ["MOVE", "CREATE", "CONNECT", "KIND", "EXPLORE"] as const;
export type Pillar = (typeof PILLARS)[number];

/** Names and one-line meanings. Safe for client and server. */
export const PILLAR_INFO: Record<Pillar, { mn: string; en: string; hintMn: string; hintEn: string }> = {
  MOVE: { mn: "Хөдөл", en: "Move", hintMn: "Бие, спорт, гадаа", hintEn: "Body, sport, outdoors" },
  CREATE: { mn: "Бүтээ", en: "Create", hintMn: "Зур, хий, тогло", hintEn: "Make, cook, draw, play" },
  CONNECT: { mn: "Холбогд", en: "Connect", hintMn: "Гэр бүл, найзтайгаа нүүр тулж", hintEn: "Face to face with family and friends" },
  KIND: { mn: "Тусал", en: "Be kind", hintMn: "Хэн нэгэнд сайн зүйл хий", hintEn: "Do something good for someone" },
  EXPLORE: { mn: "Нээ", en: "Explore", hintMn: "Шинэ газар, шинэ мэдлэг", hintEn: "New places, new knowledge" },
};

/** Whoever wants to write a quest starts with this question. An answer to it is a quest that nobody else has. */
export const PILLAR_IDEA: Record<Pillar, string> = {
  MOVE: "Ямар тоглоом найзуудыг чинь гүйлгэж чадах вэ?",
  CREATE: "Гэрт байгаа гурван зүйлээр юу хийж болох вэ?",
  CONNECT: "Аав, ээжээсээ хэзээ ч асууж байгаагүй зүйл юу вэ?",
  KIND: "Өнөөдөр хэнд жаахан тус хэрэгтэй байна вэ?",
  EXPLORE: "Сургуулийн замд чинь хэн ч анзаардаггүй юу байдаг вэ?",
};

export function isPillar(value: unknown): value is Pillar {
  return typeof value === "string" && (PILLARS as readonly string[]).includes(value);
}

/** Old quests have no pillar. They look like EXPLORE, but are not counted as it. */
export function pillarOf(quest: { pillar?: string | null }): Pillar {
  return isPillar(quest.pillar) ? quest.pillar : "EXPLORE";
}

export const DIFFICULTY_MN: Record<string, string> = {
  EASY: "Амархан",
  MEDIUM: "Дунд",
  HARD: "Хэцүү",
  LEGENDARY: "Домог",
};
export const DIFFICULTY_BOLTS: Record<string, number> = { EASY: 1, MEDIUM: 2, HARD: 3, LEGENDARY: 4 };
