import { comingHolidays } from "@/lib/holidays";
import { dayName } from "@/lib/time-words";
import { hash } from "@/lib/utils";

// «Нууц найз»: what a secret friend can do and send, and the days of a game. Safe for client and server.
// Most players are minors who may hardly know each other. So nobody writes anything: every word is from these lists.
// No word is about looks, nothing costs money, and nothing asks two people to meet alone.

/** With two people there is no secret */
export const MIN_PLAYERS = 3;
/** Hour in Mongolia at which everything comes out */
export const OUT_HOUR = 20;
/** How far ahead that day may be: one day to join and one day to do something, up to three weeks */
export const MIN_DAYS = 2;
export const MAX_DAYS = 21;
/** For so long everybody can look at who it was. Then the team can only start anew. */
export const SHOWN_DAYS = 7;
/** For so long a game is kept at all */
export const KEEP_DAYS = 30;

export interface Deed {
  id: string;
  emoji: string;
  title: string;
  /** How to do it without being found out */
  tip: string;
  /** What the other one reads when everything is out */
  did: string;
  /** Works without being in the same place, for school breaks and other towns */
  apart?: true;
  /** Months (1-12) in which it makes sense */
  months?: number[];
}

export const DEEDS: Deed[] = [
  { id: "praise", emoji: "🗣️", title: "Гурван хүнийг зэрэг магт", tip: "Түүнийг дунд нь оруулбал хэн ч таахгүй.", did: "Чамайг бусдын дунд магтсан", apart: true },
  { id: "messenger", emoji: "🕊️", title: "Өөр хүнээр мэнд дамжуул", tip: "Дамжуулсан хүн чинь нэрийг чинь хэлэхгүй гэж амлах ёстой.", did: "Өөр хүнээр мэнд дамжуулсан", apart: true },
  { id: "song", emoji: "🎵", title: "Дуртай дууг нь олж мэд", tip: "Найзуудаас нь асуу. Дараа нь бүгдэд тавьж өг.", did: "Дуртай дууг чинь олж мэдсэн", apart: true },
  { id: "card", emoji: "✏️", title: "Гараараа жижиг карт бич", tip: "Нөгөө гараараа бичвэл бичгийг чинь танихгүй. Нэрээ бичихгүй үлдээ.", did: "Нэргүй карт бичиж үлдээсэн" },
  { id: "teach", emoji: "🎓", title: "Түүгээр нэг зүйл заалга", tip: "Сайн чаддаг зүйлээ хүнд заах шиг сайхан юм байдаггүй.", did: "Чамаар нэг зүйл заалгасан", apart: true },
  { id: "laugh", emoji: "😂", title: "Чанга инээлгэ", tip: "Хошин түүх, хөгийн царай, юу ч болно.", did: "Чамайг чанга инээлгэсэн", apart: true },
  { id: "listen", emoji: "👂", title: "Гурван минут утасгүй сонс", tip: "Өдөр нь ямар байсныг асуугаад, үгийг нь бүү тасал.", did: "Чамайг утасгүй, анхааралтай сонссон" },
  { id: "crane", emoji: "🐦", title: "Цаасан тогоруу эвх", tip: "Байнга суудаг газарт нь чимээгүйхэн үлдээ.", did: "Цаасан тогоруу үлдээсэн" },
  { id: "help", emoji: "🤝", title: "Ажлыг нь хөнгөл", tip: "Хоёр, гурвуулаа зэрэг тусалбал чамайг таахгүй.", did: "Ажлыг чинь хөнгөлсөн" },
  { id: "play", emoji: "🎲", title: "Тоглоомд дууд", tip: "Нэг удаа зориуд хожигдсон ч болно.", did: "Тоглоомд дуудсан. Магадгүй зориуд хожигдсон", apart: true },
  { id: "memory", emoji: "📸", title: "Сайхан дурсамж сануул", tip: "Хамт инээсэн нэг өдрөө бүгдийн дунд ярь.", did: "Хамт инээсэн өдрийг сануулсан", apart: true },
  { id: "tea", emoji: "☕", title: "Халуун юм хувааж уу", tip: "Өөртөө цай хийхдээ нэг аяга илүү хий.", did: "Халуун цайгаа хуваасан" },
  { id: "vote", emoji: "⚡", title: "Quest-ийг нь түрүүлж үз", tip: "Зургийг нь хараад саналаа өг, нэг сайхан сэтгэгдэл бич.", did: "Quest-ийг чинь түрүүлж үзсэн", apart: true },
  { id: "favourites", emoji: "❓", title: "Дуртай гурван зүйлийг нь мэд", tip: "Хоол, кино, өнгө. Дараа нь заавал хэрэг болно.", did: "Дуртай гурван зүйлийг чинь мэдсэн", apart: true },
  { id: "snowman", emoji: "⛄", title: "Жижиг цасан хүн хий", tip: "Бүгдийн өнгөрдөг газар. Хэнд зориулсныг нь чи л мэднэ.", did: "Чамд зориулж цасан хүн хийсэн", months: [11, 12, 1, 2, 3] },
];
/** How many of them a player gets to choose from */
export const DEEDS_EACH = 3;

export interface Parcel {
  id: string;
  emoji: string;
  name: string;
  /** Written on the card inside */
  words: string;
}

/** One of these a day goes into the parcel of the other one */
export const PARCELS: Parcel[] = [
  { id: "tea", emoji: "☕", name: "Халуун цай", words: "Дулаан байгаарай!" },
  { id: "mittens", emoji: "🧤", name: "Бээлий", words: "Гар чинь бүү даараг." },
  { id: "mandarin", emoji: "🍊", name: "Мандарин", words: "Тал нь чамд, нөгөө тал нь ч бас чамд." },
  { id: "star", emoji: "⭐", name: "Од", words: "Чамд таарна гэж бодлоо." },
  { id: "battery", emoji: "🔋", name: "Цэнэг 100%", words: "Энэ удаад утсанд биш, чамд." },
  { id: "clover", emoji: "🍀", name: "Аз", words: "Маргааш орой хүртэл хүчинтэй." },
  { id: "puzzle", emoji: "🧩", name: "Дутуу хэсэг", words: "Чамгүй бол бид бүтэн биш." },
  { id: "socks", emoji: "🧦", name: "Дулаан оймс", words: "Нэг нь алга болбол би биш шүү." },
  { id: "exam", emoji: "📚", name: "Шалгалтын аз", words: "Гэхдээ жаахан давтаарай." },
  { id: "laugh", emoji: "😂", name: "Нэг инээд", words: "Чи инээхэд бүгд инээдэг." },
  { id: "map", emoji: "🗺️", name: "Газрын зураг", words: "Дараагийн адал явдалд чамайг дуудна." },
  { id: "sleep", emoji: "😴", name: "Нэг цаг илүү нойр", words: "Амралтын өдөр ашиглаарай." },
  { id: "medal", emoji: "🏅", name: "Медаль", words: "Чимээгүй хийсэн бүх сайн зүйлд чинь." },
  { id: "tree", emoji: "🌱", name: "Суулгац", words: "Чи ч бас өсөж байгаа." },
  { id: "kite", emoji: "🪁", name: "Цаасан шувуу", words: "Өнөөдөр хөнгөхөн байгаарай." },
  { id: "cookie", emoji: "🍪", name: "Жигнэмэг", words: "Идэж болохгүй ч сэтгэл нь жинхэнэ." },
];

export const deedById = (id: unknown): Deed | undefined => DEEDS.find((d) => d.id === id);
export const parcelById = (id: unknown): Parcel | undefined => PARCELS.find((p) => p.id === id);

const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
/** "2027-01-03" for 7 days after "2026-12-27" */
export const shiftDay = (day: string, by: number) => new Date(at(day) + by * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((at(to) - at(from)) / 86_400_000);
/** The moment at which the games of this day come out */
export const outAt = (day: string) => new Date(at(day) + (OUT_HOUR - 8) * 3_600_000);
/** That moment, as somebody would say it `left` days before, inside a sentence. The invisible signs keep a date on one line. */
export const outWords = (day: string, left: number) => `${left < 1 ? "өнөөдөр" : left === 1 ? "маргааш" : `${dayName(day).replace("-", "-\u2060").replaceAll(" ", "\u00A0")},`} ${OUT_HOUR}:00\u00A0цагт`;

/** What a player can do for `playerId`. The same three every time, and two of them work from far away. `month` is that of the draw. */
export function deedsFor(gameId: string, playerId: string, month: number): Deed[] {
  const order = (a: Deed, b: Deed) => hash(gameId + playerId + a.id) - hash(gameId + playerId + b.id);
  const fit = DEEDS.filter((d) => !d.months || d.months.includes(month)).sort(order);
  const apart = fit.filter((d) => d.apart).slice(0, DEEDS_EACH - 1);
  return [...apart, fit.find((d) => !apart.includes(d))!].sort(order);
}

export interface DayOption {
  day: string;
  left: number;
  /** The holiday on that day */
  holiday: string | null;
}

/** Days on which a new game may come out: the next holiday, if it is near, and three plain ones. */
export function dayOptions(today: string): DayOption[] {
  const next = comingHolidays(null, today).find((c) => c.next && !c.next.about && c.next.left >= MIN_DAYS && c.next.left <= MAX_DAYS);
  const plain = [3, 7, 14].filter((left) => left !== next?.next?.left).map((left) => ({ day: shiftDay(today, left), left, holiday: null }));
  return [...(next ? [{ day: next.next!.date, left: next.next!.left, holiday: next.holiday.name }] : []), ...plain].sort((a, b) => a.left - b.left);
}
