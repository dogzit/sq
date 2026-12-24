import type { BossInfo } from "@/lib/bosses";
import type { Pillar } from "@/lib/pillars";

/** What can be bought. Prepaid for 30 days, never renewed by itself. Money never buys XP, coins or damage. Safe for client and server. */
export const PLANS = {
  PLUS_30: { name: "Plus", price: 4900, days: 30 },
  PARTY_PASS_30: { name: "Багийн пасс", price: 9900, days: 30 },
} as const;
export type Product = keyof typeof PLANS;
export const isProduct = (v: unknown): v is Product => typeof v === "string" && Object.hasOwn(PLANS, v);

/** App colours a Plus member can pick. The values live in globals.css under [data-accent]. */
export const ACCENTS = [
  { key: "lime", name: "Лайм", color: "#C8FF3D" },
  { key: "pink", name: "Ягаан", color: "#FF7AB2" },
  { key: "cyan", name: "Мөс", color: "#5BE1FF" },
  { key: "gold", name: "Нар", color: "#FFC83D" },
  { key: "violet", name: "Нил", color: "#B79CFF" },
] as const;
export type Accent = (typeof ACCENTS)[number]["key"];
export const isAccent = (v: unknown): v is Accent => ACCENTS.some((a) => a.key === v);

/** Fixed choices instead of free text, so nobody can name a boss after a classmate. */
export const QUEST_THEMES = {
  exams: { name: "Шалгалтын үе", brief: "Шалгалтын үе: хичээлийн завсраар амрах, бие биедээ туслах, тархиа сэргээх." },
  city: { name: "Хотоо нээх", brief: "Хотынхоо урьд анзаараагүй буланг нээх." },
  food: { name: "Хоол", brief: "Хоол хийх, амтлах, хуваалцах." },
  family: { name: "Гэр бүл", brief: "Гэр бүл, өвөө эмээ, дүү нартайгаа цаг өнгөрөөх." },
  sport: { name: "Хөдөлгөөн", brief: "Спорт, хөдөлгөөн, хамтын тоглоом." },
  laugh: { name: "Инээд", brief: "Бие биеэ инээлгэх, тэнэг хэрнээ халгүй зүйл." },
  kindness: { name: "Сайн үйл", brief: "Хэн нэгэнд чимээгүйхэн сайн зүйл хийх." },
  movie: { name: "Кино шиг", brief: "Кинонд гардаг шиг мөч бүтээх: дүр, байрлал, гэрэл." },
} as const;
export type QuestTheme = keyof typeof QUEST_THEMES;
export const isQuestTheme = (v: unknown): v is QuestTheme => typeof v === "string" && Object.hasOwn(QUEST_THEMES, v);

type Look = Pick<BossInfo, "name" | "line" | "taunts">;
export const BOSS_LOOKS: Record<string, Look> = {
  exam: { name: "ШАЛГАЛТ", line: "Шөнө бүр зүүдэнд ордог", taunts: ["Маргааш гэхэд бүгдийг мартана даа.", "Та нар хамтдаа давтаад байгаа юм уу?!", "Арай... тэнцчихэж байгаа юм биш биз..."] },
  monday: { name: "ДАВАА ГАРАГ", line: "Долоо хоног бүр буцаж ирдэг", taunts: ["Дахиад 5 минут унтчих.", "Хэн ийм эрт инээгээд байна?!", "Үгүй ээ... Мягмар болчихлоо..."] },
  later: { name: "ДАРАА ХИЙНЭ", line: "Хугацааны сүүлчийн шөнөөр амьдардаг", taunts: ["Маргааш эхэлье. Маргааш.", "Яагаад өнөөдөр хийчихэв?!", "Дараа... дараа... гэж..."] },
  threeam: { name: "ШӨНИЙН 3 ЦАГ", line: "Нойрыг чинь хулгайлдаг", taunts: ["Унтах болоогүй ээ, дөнгөж 3 цаг.", "Утсаа тавиад унтчихлаа гэж үү?!", "Гэрэл... унтарч... байна..."] },
  homework: { name: "ГЭРИЙН ДААЛГАВАР", line: "Нэгийг хийхэд хоёр болдог", taunts: ["Хэдэн хуудас үлдсэн гэж бодож байна?", "Дуусгачихлаа гэж үү? Бүгдийг нь?!", "Сүүлийн... дасгал..."] },
  couch: { name: "БУЙДАН", line: "Нэг суувал босгодоггүй", taunts: ["Гадаа хүйтэн. Хэвт.", "Хөөе, буцаад суу!", "Хэн ч... дээр минь... алга..."] },
};
export const isBossLook = (v: unknown): v is string => typeof v === "string" && Object.hasOwn(BOSS_LOOKS, v);

/** The week's boss with the name the party picked. The body, HP and reward stay the same for everyone. The boss of an event keeps its name. */
export function dressBoss(boss: BossInfo, look: string | null | undefined): BossInfo {
  return isBossLook(look) && !boss.special ? { ...boss, ...BOSS_LOOKS[look] } : boss;
}

/** How the person feels right now. `brief` goes to the quest writer, `pillars` choose from the hand-written pool. */
export const MOODS = {
  BORED: { name: "Уйдсан", brief: "Одоо уйтгартай байна. Гэнэтийн, сонин, урьд хийгээгүй зүйл санал болго.", pillars: ["EXPLORE", "CREATE"] },
  TIRED: { name: "Ядарсан", brief: "Ядарсан байна. Тайван, хөнгөн, амраадаг зүйл санал болго.", pillars: ["CREATE", "KIND"] },
  WIRED: { name: "Эрч хүчтэй", brief: "Эрч хүчээр дүүрэн байна. Биеэ хөдөлгөх зүйл санал болго.", pillars: ["MOVE"] },
  LOW: { name: "Гунигтай", brief: "Сэтгэл тавгүй байна. Зөөлөн, дотно, дарамтгүй зүйл: итгэдэг хүнтэйгээ нүүр тулах эсвэл өөртөө сайн хандах. Гунигийг нь бүү дурд, бүү зааварла.", pillars: ["CONNECT", "KIND"] },
  SOCIAL: { name: "Хүнтэй баймаар", brief: "Хүнтэй хамт баймаар байна. Гэр бүл, найзтайгаа нүүр тулж хийх зүйл санал болго.", pillars: ["CONNECT"] },
} as const satisfies Record<string, { name: string; brief: string; pillars: Pillar[] }>;
export type Mood = keyof typeof MOODS;
export const isMood = (v: unknown): v is Mood => typeof v === "string" && Object.hasOwn(MOODS, v);
export const FREE_MINUTES = [10, 20, 40, 60] as const;
