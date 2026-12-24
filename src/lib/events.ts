import type { BossInfo } from "@/lib/bosses";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import type { PoolQuest } from "@/lib/quest-pool";

// Short events with their own boss, their own quests and things that never come back. Safe for client and server.

export type EventQuest = Omit<PoolQuest, "team" | "season"> & { key: string };

/** How an event looks where it is announced. The boss and the frame are drawn in Boss.tsx and AvatarFrame.tsx. */
export interface EventLook {
  /** Stands before its messages */
  emoji: string;
  /** Its card, and the time that is left written on it */
  card: string;
  accent: string;
  /** What lies on the upper edge of the card */
  edge: "snow" | "pattern" | "lace";
  /** What grows with every finished quest, and the words above it */
  row: "lamps" | "boov" | "hearts";
  rowTitle: string;
  rowLine: string;
}

export interface GameEvent {
  id: string;
  name: string;
  line: string;
  look: EventLook;
  /** First and last day in Mongolia. Whole weeks from Monday to Sunday, because a boss lives for a week. */
  first: string;
  last: string;
  boss: BossInfo;
  quests: EventQuest[];
  /** What so many finished quests give. `value` is a frame or a title of shop-catalog.ts that nobody can buy. */
  rewards: { need: number; value: string }[];
}

export const EVENTS: GameEvent[] = [
  {
    id: "newyear-2027",
    name: "Шинэ жил 2027",
    line: "Таван quest, нэг өвгөн, дахиж гарахгүй хүрээ",
    look: { emoji: "🎄", card: "#8E1030", accent: "#FFD564", edge: "snow", row: "lamps", rowTitle: "Гирляндаа асаа", rowLine: "Quest батлагдах бүрд нэг гэрэл асна" },
    first: "2026-12-28",
    last: "2027-01-03",
    boss: {
      id: "NEWYEAR",
      name: "ДЭЛГЭЦИЙН ӨВГӨН",
      nameEn: "Grandpa Screen",
      line: "Бэлгийн оронд мэдэгдэл тараадаг",
      taunts: ["Хо хо хо! 12 цагт бүгд утас руугаа хараарай!", "Хөөе! Яагаад бие биеэ тэврээд байгаа юм?!", "Үгүй ээ... хэн ч... шууд дамжуулахгүй байна..."],
      special: true,
    },
    quests: [
      { key: "phones", title: "📵 Утасгүй ширээ", description: "Гэр бүлийнхнийхээ утсыг нэг хайрцагт хийгээд хамт хоолло. Сүүлчийн утсаар хайрцгаа зураг аваад түүнийгээ ч бас хий.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 45, outdoor: false, bonusClass: "NONE" },
      { key: "cards", title: "💌 Гурван мэндчилгээ", description: "Гурван хүнд шинэ жилийн мэндчилгээг гараар бичээд өөрөө гардуулж өг. Нэг нь хөрш, багш эсвэл манаач байг. Өгөхөөсөө өмнө зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "CLOWN" },
      { key: "tree", title: "🎄 Хамгийн ойрын гацуур", description: "Гэр бүл, найзуудтайгаа дулаан хувцаслаад хамгийн ойрын чимэглэсэн гацуур руу яв. Хэт хүйтэн бол сургууль, дэлгүүрийнх ч болно. Хамт зургаа ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: true, bonusClass: "TANK" },
      { key: "letter", title: "✉️ 2027 оны надад", description: "Ирэх жилийн өөртөө захидал бич: юугаараа бахархаж байна, юу сурмаар байна? Дугтуйлаад дээр нь «2027.12.31-нд нээнэ» гэж бичээд зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
      { key: "disco", title: "🕺 Гэрийн диско", description: "Гэрийнхэнтэйгээ нэг дуунд эхнээс нь дуустал бүжиглэ. Эмээ, өвөө хоёр нэгдвэл шууд ялалт. Зураг эсвэл 15 секундын бичлэг илгээ.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
    ],
    rewards: [
      { need: 3, value: "newyear-2027" },
      { need: 5, value: "Өвлийн баатар" },
    ],
  },
  {
    // The week of getting ready. Calendars do not agree on the first day of Tsagaan Sar 2027 (most say Sunday
    // 2027-02-07), so no text here names one.
    id: "tsagaansar-2027",
    name: "Цагаан сарын бэлтгэл",
    line: "Таван quest, таван үе боов, дахиж гарахгүй хүрээ",
    look: { emoji: "🥟", card: "#12508F", accent: "#FFD564", edge: "pattern", row: "boov", rowTitle: "Тавгаа зас", rowLine: "Quest батлагдах бүрд нэг үе боов нэмэгдэнэ" },
    first: "2027-02-01",
    last: "2027-02-07",
    boss: {
      id: "GUEST",
      name: "WI-FI ЗОЧИН",
      nameEn: "The Wi-Fi Guest",
      line: "Мэнд мэдэхээсээ өмнө Wi-Fi-ийн код асуудаг",
      taunts: ["Амар байна уу? Wi-Fi-ийн код хэд вэ?", "Хөөе! Яагаад бүгд утасгүй сууж байгаа юм?!", "Сүлжээ... тасарч... байна..."],
      special: true,
    },
    quests: [
      { key: "buuz", title: "🥟 Арван бууз", description: "Гэрийнхэнтэйгээ бууз чимх. Чи арвыг нь өөрөө хий. Хамгийн хөөрхөн, хамгийн инээдтэй хоёроо зэрэгцүүлж зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 45, outdoor: false, bonusClass: "MAGE" },
      { key: "story", title: "👵 Эмээгийн Цагаан сар", description: "Хамгийн ахмад хамаатнаасаа багадаа Цагаан сарыг яаж тэмдэглэдэг байсныг асуу. Утсаар ч болно. Гайхсан гурван зүйлээ бичээд зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "NONE" },
      { key: "clean", title: "🧹 Хэн ч хэлээгүй цэвэрлэгээ", description: "Гэрийнхээ нэг өрөөг хэлүүлэхгүйгээр цэвэрлэ: шал, тоос, тавиур. Өмнөх, дараах хоёр зургаа ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "TANK" },
      { key: "eagle", title: "🦅 Гарьд шиг дэв", description: "Бөхчүүд шиг гурван удаа тойрч дэв. Гэрийнхнээ ч дэвүүлээд хэн нь хамгийн сүрлэгийг шийд. Зураг эсвэл 15 секундын бичлэг илгээ.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
      { key: "custom", title: "🧣 Нэг ёс заалга", description: "Золгох, хадаг барих, идээ засах: аль нэгийг нь ахмад хүнээр заалга. Урьд нь юуг буруу хийдэг байсан бэ? Зөв хийж байгаагаа зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
    ],
    rewards: [
      { need: 3, value: "tsagaansar-2027" },
      { need: 5, value: "Битүү цатгалан" },
    ],
  },
  {
    // The week of the fourteenth of February, for friends and families as much as for couples
    id: "heart-2027",
    name: "Зүрхний долоо хоног",
    line: "Таван quest, таван зүрх, дахиж гарахгүй хүрээ",
    look: { emoji: "💌", card: "#7A1E7E", accent: "#FFC2E0", edge: "lace", row: "hearts", rowTitle: "Таван зүрх", rowLine: "Quest батлагдах бүрд нэг зүрх асна" },
    first: "2027-02-08",
    last: "2027-02-14",
    boss: {
      id: "CUPID",
      name: "ЗҮРХ ЦАЦАГЧ",
      nameEn: "Copy-Paste Cupid",
      line: "Нэг зүрхийг бүх хүнд хуулж явуулдаг",
      taunts: ["Чамд зүрх! Бас өөр хоёр зуун хүнд.", "Юу?! Гараар бичсэн захидал гэнэ ээ?!", "Миний зүрх... хуулбар... байсан юм..."],
      special: true,
    },
    quests: [
      { key: "letter", title: "💌 Гараар бичсэн захидал", description: "Чухал нэг хүндээ захидал бич: ээж, найз, багш, хэн ч байж болно. Хуулбар биш, өөрийнхөө үгээр. Дугтуйлаад гаднаас нь зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
      { key: "secret", title: "🤫 Нууц сайн үйл", description: "Хэн нэгэнд хэлэлгүй нэг сайн зүйл хий: аягыг нь угаа, гутлыг нь арч, ширээн дээр нь чихэр үлдээ. Ул мөрөө зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
      { key: "praise", title: "🗣️ Гурван магтаал", description: "Гурван хүнд нүүр тулж жинхэнэ магтаал хэл: юу нь, яагаад гоё вэ? Нэгтэй нь инээж байгаад хамт зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
      { key: "pulse", title: "🫀 Зүрхээ хөөргө", description: "Судсаа нэг минут тоол. Гурван минут үсэр, бүжиглэ, эсвэл шатаар гүй. Дахиад тоол. Хоёр тоогоо цаасан дээр бичээд зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
      { key: "hunt", title: "❤️ Зүрхний ан", description: "Хэн ч зураагүй, өөрөө үүссэн гурван зүрх ол: цасан дээр, модны холтсон дээр, цайны аяганд. Хамгийн гоёынх нь зургийг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
    ],
    rewards: [
      { need: 3, value: "heart-2027" },
      { need: 5, value: "Халуун сэтгэл" },
    ],
  },
];

/** An event is shown this many days before it begins, so people can get ready. */
const SOON_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/** First moment of the first day, and of the day after the last one. */
export function eventBounds(event: Pick<GameEvent, "first" | "last">): { start: Date; end: Date } {
  return { start: new Date(`${event.first}T00:00:00+08:00`), end: new Date(Date.parse(`${event.last}T00:00:00+08:00`) + DAY_MS) };
}

export function liveEvent(now = new Date()): GameEvent | null {
  const day = mongoliaDateKey(now);
  return EVENTS.find((e) => day >= e.first && day <= e.last) ?? null;
}

/** The event to talk about: the one that runs, or one that begins within days. */
export function shownEvent(now = new Date()): GameEvent | null {
  return liveEvent(now) ?? liveEvent(new Date(now.getTime() + SOON_DAYS * DAY_MS)) ?? null;
}

export const eventById = (id: unknown): GameEvent | null => EVENTS.find((e) => e.id === id) ?? null;

/** The event that gives this frame or title. Null for everything that is for sale. */
export const eventOfItem = (value: string): GameEvent | null => EVENTS.find((e) => e.rewards.some((r) => r.value === value)) ?? null;

const dayNumber = (key: string) => Date.parse(`${key}T00:00:00Z`) / DAY_MS;

/** How long until it begins, or how long it still runs, in words. */
export function eventWhen(event: Pick<GameEvent, "first" | "last">, now = new Date()): string {
  const today = dayNumber(mongoliaDateKey(now));
  const begins = dayNumber(event.first) - today;
  if (begins > 0) return begins === 1 ? "Маргааш эхэлнэ" : `${begins} хоногийн дараа эхэлнэ`;
  const ends = dayNumber(event.last) - today;
  if (ends < 0) return "Дууссан";
  return ends === 0 ? "Өнөө шөнө дуусна" : ends === 1 ? "Маргааш дуусна" : `${ends} хоног үлдлээ`;
}

/** Around midnight of New Year the app asks for nothing. It sends people to each other. */
export function newYearNight(now = new Date()): "before" | "after" | null {
  const day = mongoliaDateKey(now).slice(5);
  const hour = (now.getUTCHours() + 8) % 24;
  if (day === "12-31" && hour >= 21) return "before";
  return day === "01-01" && hour < 3 ? "after" : null;
}

/** The decorated city: from the middle of December until a week into January. */
export function isFestive(now = new Date()): boolean {
  const day = mongoliaDateKey(now).slice(5);
  return day >= "12-15" || day <= "01-07";
}
