import { isBirthdayOn } from "@/lib/mongolia-time";
import type { Pillar } from "@/lib/pillars";

// Everything two people can pick, answer or send. Safe for client and server.
// Most players are minors: every idea is in a public place in daytime or at home with family around.

/** Public places in Ulaanbaatar. Positions: © OpenStreetMap contributors. */
export const PLACES = {
  square: { name: "Сүхбаатарын талбай", at: [47.9188, 106.9169] },
  store: { name: "Их дэлгүүр", at: [47.917, 106.9063] },
  zaisan: { name: "Зайсан толгой", at: [47.884, 106.9155] },
  buddha: { name: "Зайсангийн Буддагийн цэцэрлэг", at: [47.8863, 106.9124] },
  garden: { name: "Үндэсний цэцэрлэгт хүрээлэн", at: [47.8966, 106.9791] },
  botanic: { name: "Ботаникийн цэцэрлэг", at: [47.9108, 106.9999] },
  amusement: { name: "Хүүхдийн парк", at: [47.9101, 106.9214] },
  gandan: { name: "Гандан хийд", at: [47.922, 106.8948] },
  bogd: { name: "Богд хааны ордон музей", at: [47.8974, 106.907] },
  chinggis: { name: "Чингис хаан музей", at: [47.9227, 106.9149] },
  national: { name: "Монголын үндэсний музей", at: [47.9208, 106.9154] },
  choijin: { name: "Чойжин ламын сүм музей", at: [47.9151, 106.9183] },
  bridge: { name: "Энх тайваны гүүр", at: [47.9078, 106.913] },
} as const satisfies Record<string, { name: string; at: readonly [number, number] }>;
export type PlaceId = keyof typeof PLACES;

export interface DateIdea {
  id: string;
  title: string;
  description: string;
  pillar: Pillar;
  minutes: number;
  /** Where it could be. Without a place it works anywhere. */
  places?: PlaceId[];
  /** Outside for longer than a short walk: hidden in harsh weather */
  long?: true;
  /** Months (1-12) in which it makes sense */
  months?: number[];
  /** Only on these days of every year, first and last as "MM-DD". Such a card lies on top. */
  days?: [string, string];
  /** Only where its places are */
  capital?: true;
}

const WINTER = [11, 12, 1, 2, 3];
const SUMMER = [5, 6, 7, 8, 9];
const VALENTINE: [string, string] = ["02-08", "02-14"];

export const DATE_IDEAS: DateIdea[] = [
  { id: "cocoa-walk", title: "☕ Халуун шоколадтай алхалт", description: "Халуун уух юм аваад хоёулаа нэг тойрог алх. Аяган дээрээ бие биеийнхээ нэрийг бичээд зургийг нь ав.", pillar: "EXPLORE", minutes: 30, places: ["square", "store"] },
  { id: "two-buuz", title: "🥟 Хоёр хүний бууз", description: "Гэрийнхэнтэйгээ цуг тус бүр таван бууз чимх. Хэнийх нь илүү хөөрхөн болсныг зургаар харуул.", pillar: "CREATE", minutes: 60 },
  { id: "snow-twins", title: "⛄ Цасан ихрүүд", description: "Бие биеэ дуурайлгаж хоёр жижиг цасан хүн хий. Ороолт, малгайг нь март уу гэж үү?", pillar: "CREATE", minutes: 25, months: WINTER, places: ["garden", "square"] },
  { id: "skate", title: "⛸️ Мөсөн дээр хоёулаа", description: "Ойрынхоо гулгуурын талбай дээр гурван тойрог. Унасан тоогоо бүү нуу.", pillar: "MOVE", minutes: 60, months: [12, 1, 2], long: true },
  { id: "stars", title: "🌌 Долоон бурхан", description: "Орой 21 цагаас өмнө гэрийнхээ гадаа гараад Долоон бурхан одыг ол. Өөр өөр газраас ч болно.", pillar: "EXPLORE", minutes: 15 },
  { id: "sunset", title: "🌇 Нар жаргахыг хар", description: "Өндөр газраас нар жаргахыг хараад тус бүр нэг зураг ав. Харанхуй болохоос өмнө гэр лүүгээ.", pillar: "EXPLORE", minutes: 45, places: ["zaisan", "buddha"], long: true },
  { id: "silly-faces", title: "📸 Гурван хөгийн царай", description: "Гурав хүртэл тоолоод хамгийн хөгийн царайгаа гарга. Инээлгүй тэссэн нь ялна.", pillar: "CREATE", minutes: 10 },
  { id: "one-earphone", title: "🎧 Нэг чихэвч, хоёр дуу", description: "Чихэвчээ хуваагаад тус бүр нэг дуу сонсго. Яагаад энэ дуу гэдгээ хэл.", pillar: "CONNECT", minutes: 15 },
  { id: "read-aloud", title: "📚 Чанга унших цаг", description: "Нэг ном сонгоод ээлжлээд нэг нэг хуудас чанга унш. Дүр бүрийг өөр хоолойгоор.", pillar: "CONNECT", minutes: 30 },
  { id: "museum-hunt", title: "🏛️ Музейн хамгийн хачин зүйл", description: "Тус бүр хамгийн хачин үзмэрээ олоод нөгөөдөө тайлбарла. Зураг авч болох эсэхийг эхлээд асуу.", pillar: "EXPLORE", minutes: 90, places: ["chinggis", "national", "choijin", "bogd"] },
  { id: "bridge-wish", title: "🌉 Гүүрэн дээрх хүсэл", description: "Гүүрний дундаас хотоо харж байгаад нэг нэг хүсэл хэл. Биелэх нь удахгүй.", pillar: "CONNECT", minutes: 20, places: ["bridge"], capital: true },
  { id: "minute-portrait", title: "🎨 60 секундийн хөрөг", description: "Цаг тавиад бие биеэ нэг минутад зур. Арилгуур хэрэглэхгүй. Хоёр зургаа зэрэгцүүлээд ав.", pillar: "CREATE", minutes: 10 },
  { id: "one-song-dance", title: "🕺 Нэг дууны бүжиг", description: "Нэг дуунд зориулж дөрвөн хөдөлгөөн зохиогоод хамт бүжигл. Хэн ч харахгүй байгаа.", pillar: "MOVE", minutes: 20 },
  { id: "pigeons", title: "🕊️ Гандангийн тагтаа", description: "Гандан орж тагтаанд тариа цацаж өг. Нэг тагтаанд хамтдаа нэр өг.", pillar: "KIND", minutes: 40, places: ["gandan"], long: true, capital: true },
  { id: "future-letter", title: "💌 Нэг сарын дараах захидал", description: "Бие биедээ богино захидал бичээд дугтуйл. Дээр нь нэг сарын дараах огноог бич, түүнээс өмнө онгойлгохгүй.", pillar: "CREATE", minutes: 20 },
  { id: "good-deed", title: "🧣 Хоёр хүний сайн үйл", description: "Хамтдаа нэг хүнд тусал: цас цэвэрлэ, юм өргөлц, хаалга бариарай. Талархсан үгийг нь санаж ав.", pillar: "KIND", minutes: 30 },
  { id: "three-ingredients", title: "🍳 Гурван орцтой хоол", description: "Хөргөгчнөөс гурван орц сонгоод хамт хоол хий. Нэрийг нь хоёулаа зохио.", pillar: "CREATE", minutes: 45 },
  { id: "loser-makes-tea", title: "🎲 Ялагдсан нь цай чанана", description: "Ширээний ямар ч тоглоом гурван удаа. Ялагдсан нь цай, ялсан нь жигнэмэг хариуцна.", pillar: "CONNECT", minutes: 40 },
  { id: "shagai", title: "🐏 Дөрвөн бэрх", description: "Дөрвөн шагай хаяад хоёулаа нэг нэг юм таамагла. Дөрвөн бэрх буутал нь зогсохгүй.", pillar: "CONNECT", minutes: 20 },
  { id: "new-year-lights", title: "🎄 Гэрлийн зам", description: "Шинэ жилийн гэрэл чимэглэл хамгийн гоё газрыг олоод тэр дор нь зургаа ав.", pillar: "EXPLORE", minutes: 30, months: [12, 1], places: ["square", "store"] },
  { id: "colour-hunt", title: "🟡 Нэг өнгийн ан", description: "Нэг өнгө сонго. Тэр өнгөтэй арван зүйлийг гудамжнаас хэн түрүүлж олох вэ?", pillar: "EXPLORE", minutes: 30, places: ["garden", "square"], long: true },
  { id: "zaisan-steps", title: "⛰️ Зайсангийн шат", description: "Шатны гишгүүрийг хоёулаа тоолоод ор. Өөр өөр тоо гарвал дахиад нэг удаа!", pillar: "MOVE", minutes: 45, places: ["zaisan"], long: true, capital: true },
  { id: "winter-ice-cream", title: "🍦 Хүйтэнд зайрмаг", description: "Гадаа хүйтэн байхад дотор зайрмаг ид. Хэн түрүүлж тархиа хөлдөөх вэ?", pillar: "CONNECT", minutes: 20, months: WINTER },
  { id: "one-plant", title: "🌱 Нэг ургамал, хоёр эзэн", description: "Нэг үр эсвэл мөчир тариад нэр өг. Долоо хоног бүр ээлжилж усална.", pillar: "CREATE", minutes: 20 },
  { id: "childhood", title: "🧸 Хүүхэд насны түүх", description: "Хамгийн хөгжилтэй хүүхэд насны түүхээ бие биедээ ярь. Инээж байгаа царайгаа зургаар ав.", pillar: "CONNECT", minutes: 20 },
  { id: "handshake", title: "🤝 Нууц мэндчилгээ", description: "Зөвхөн та хоёрын мэдэх, таван хөдөлгөөнтэй гар мэндчилгээ зохио. Бичлэг болговол бүр сайн.", pillar: "CREATE", minutes: 10 },
  { id: "home-cinema", title: "🍿 Гэрийн кино театр", description: "Дэр, хөнжлөөр суудал засаад гэрийнхэнтэйгээ кино үз. Тасалбараа гараараа хий.", pillar: "CONNECT", minutes: 120 },
  { id: "hour-offline", title: "📵 Нэг цаг утасгүй", description: "Хоёр утсаа нэг хайрцагт хийгээд нэг цаг онгойлгохгүй. Хайрцагны зургийг эхлэхээс өмнө ав.", pillar: "CONNECT", minutes: 60 },
  { id: "matching-socks", title: "🧦 Ижил оймс", description: "Өнөөдөр хоёулаа ижил өнгийн оймс өмс. Хөлнийхөө зургийг зэрэгцүүлээд ав.", pillar: "CREATE", minutes: 10 },
  { id: "tiny-gift", title: "🎁 2,000₮-ийн бэлэг", description: "Тус бүр 2,000₮-өөс хэтрэхгүй бэлэг ол, эсвэл өөрөө хий. Яагаад үүнийг сонгосноо хэл.", pillar: "KIND", minutes: 30 },
  { id: "line-by-line", title: "✍️ Ээлжилсэн шүлэг", description: "Нэг нь нэг мөр, нөгөө нь дараагийнхыг. Найман мөр болоход чанга унш.", pillar: "CREATE", minutes: 15 },
  { id: "slow-run", title: "🏃 Ярьж чадах хурдаар", description: "Хоёр километр хамт гүй. Хэн нэг нь ярьж чадахаа болибол хурдаа хас.", pillar: "MOVE", minutes: 30, places: ["garden"], months: [4, ...SUMMER, 10], long: true },
  { id: "snow-angels", title: "❄️ Цасан сахиусан", description: "Зэрэгцээд цасан дээр хэвтэж далавч гарга. Дээрээс нь зургийг нь ав.", pillar: "MOVE", minutes: 15, months: WINTER, places: ["garden"] },
  { id: "three-languages", title: "🔤 «Хамтдаа» гурван хэлээр", description: "«Хамтдаа» гэдэг үгийг гурван шинэ хэлээр сур. Гоё бичээд зургийг нь ав.", pillar: "EXPLORE", minutes: 15 },
  { id: "family-tea", title: "🫖 Гэр бүлтэй цай", description: "Нэгнийхээ гэр бүлтэй хамт цай уу. Ээж, ааваас нь нэг хөгжилтэй түүх асуу.", pillar: "CONNECT", minutes: 45 },
  { id: "wild-flowers", title: "🌼 Гурван цэцэг", description: "Гурван өөр цэцэг олоод нэрийг нь мэд. Таслахгүй, зөвхөн зургийг нь ав.", pillar: "EXPLORE", minutes: 40, months: [6, 7, 8], places: ["botanic", "garden"] },
  { id: "cloud-zoo", title: "☁️ Үүлний амьтад", description: "Зүлгэн дээр хэвтээд үүлнээс таван амьтан ол. Нэгийг нь заагаад зураг ав.", pillar: "CONNECT", minutes: 20, months: SUMMER, places: ["garden", "amusement"] },
  { id: "memory-jar", title: "🫙 Дурсамжийн сав", description: "Хоосон саванд хамтдаа хийсэн гурван зүйлээ цаасан дээр бичээд хий. Сар бүр нэмнэ.", pillar: "CREATE", minutes: 20 },
  { id: "sled", title: "🛷 Чарганы уралдаан", description: "Чарга, эсвэл картон хайрцагтай намхан толгой дээр гурван удаа гулга. Замаас хол.", pillar: "MOVE", minutes: 40, months: [12, 1, 2], long: true },
  { id: "two-letters", title: "💌 Хоёр захидал, нэг цаг", description: "Нэгэн зэрэг бие биедээ захидал бич. Зэрэг солилцоод чимээгүй унш. Дараа нь дугтуйных нь зургийг ав, дотрыг нь биш.", pillar: "CREATE", minutes: 30, days: VALENTINE },
  { id: "first-place", title: "🗺️ Анх танилцсан газар", description: "Анх танилцсан газартаа өдрөөр очоод тэр үеийнхээ байрлалаар зураг ав. Хол бол тэр мөчийг хамтдаа зур.", pillar: "EXPLORE", minutes: 40, long: true, days: VALENTINE },
  { id: "five-reasons", title: "❤️ Таван шалтгаан", description: "Нэгнийхээ таалагддаг таван зүйлийг цаасан зүрхэн дээр бичээд өг. Нэг нь заавал инээдтэй байна.", pillar: "KIND", minutes: 20, days: VALENTINE },
  { id: "teach-me", title: "🧠 Надад нэгийг заа", description: "Тус бүр чаддаг нэг зүйлээ нөгөөдөө арван минутад заа: зангилаа, аккорд, хөзрийн мэх.", pillar: "EXPLORE", minutes: 25 },
];

const BY_ID = new Map(DATE_IDEAS.map((i) => [i.id, i]));
export const ideaById = (id: unknown): DateIdea | undefined => (typeof id === "string" ? BY_ID.get(id) : undefined);

/** Small steady number from a text, so both people get the same order and the same question. */
const hash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** What the cards depend on. It is the same for both people of a pair. */
export interface PairDay {
  month: number;
  /** "MM-DD", for the cards of a special week */
  day?: string;
  harsh: boolean;
  /** Both live in Ulaanbaatar, where the places are */
  capital?: boolean;
}

/** The cards still to swipe, in the same order for both people, so that likes can meet. */
export function deckFor(pairId: string, seen: string[], { month, day = "", harsh, capital = true }: PairDay): DateIdea[] {
  const gone = new Set(seen);
  return DATE_IDEAS
    .filter((i) => !gone.has(i.id) && (!i.months || i.months.includes(month)) && (!i.days || (day >= i.days[0] && day <= i.days[1])) && !(i.long && harsh) && (capital || !i.capital))
    .sort((a, b) => Number(!!b.days) - Number(!!a.days) || hash(pairId + a.id) - hash(pairId + b.id));
}

export const QUESTIONS = [
  "Намайг анх хараад юу гэж бодсон бэ?",
  "Миний ямар зан чиний инээдийг хүргэдэг вэ?",
  "Хамт очиж үзмээр нэг газар?",
  "Өнөөдөр чамайг юу инээлгэсэн бэ?",
  "Хамгийн дуртай хоолоо ганц өгүүлбэрээр магтаад үз.",
  "Бид хоёр амьтан байсан бол ямар амьтан байх байсан бэ?",
  "Надтай хийсэн хамгийн гоё зүйл юу байсан бэ?",
  "Супер хүчтэй болвол юуг сонгох вэ?",
  "Багадаа юу болохыг мөрөөддөг байсан бэ?",
  "Миний тухай саяхан мэдсэн нэг зүйл?",
  "Борооны үнэр, цасны чимээ хоёрын аль нь вэ? Яагаад?",
  "Энэ долоо хоногт чамд юу хэцүү байв?",
  "Чамд хэн үлгэр дуурайл болдог вэ?",
  "Бидний тухай кино гарвал нэр нь юу байх вэ?",
  "Ямар дуу намайг санагдуулдаг вэ?",
  "Гурван хүсэл биелдэг бол эхнийх нь юу вэ?",
  "Хамгийн сүүлд юунаас болж уйлтлаа инээв?",
  "Чи өглөөний хүн үү, шөнийн хүн үү?",
  "Надаас юу сурмаар байна?",
  "Хамгийн дуртай улирал, тэр үед хийдэг зүйл?",
  "Чамд хамгийн их таалагдсан бэлэг юу байсан бэ?",
  "Уур чинь хүрсэн үед надаас юу хүсэх вэ?",
  "Арван жилийн дараа өөрийгөө хаана харж байна?",
  "Гэр бүлийнхээ ямар уламжлалд дуртай вэ?",
  "Хэрэв маргааш хичээлгүй бол юу хийх вэ?",
  "Миний хэлсэн ямар үг санаанд чинь үлдсэн бэ?",
  "Чи юунаас хамгийн их айдаг вэ?",
  "Хамгийн сүүлд хэнд тусалсан бэ?",
  "Ямар үнэр чамд гэрээ санагдуулдаг вэ?",
  "Бид хоёрын хэн нь илүү зөрүүд вэ? Жишээ!",
  "Чиний бодлоор сайн найз гэж ямар хүн бэ?",
  "Ганц өдөр хэн нэгнийх нь оронд байж болбол хэн?",
  "Утасгүй нэг өдөр: юу хийх вэ?",
  "Ямар номонд, кинонд амьдармаар байна?",
  "Өнгөрсөн сард өөрөөрөө юугаар бахархав?",
  "Надад ямар хоч зохих вэ?",
  "Хамгийн инээдтэй зүүдээ яриад өгөөч.",
  "Чамд ямар магтаал хамгийн их хүрдэг вэ?",
  "Бид хоёр хамт юу сурвал гоё вэ?",
  "Хэзээ ч мартахгүй нэг багш чинь хэн бэ?",
  "Халаасанд чинь яг одоо юу байна?",
  "Чи намайг гурван үгээр дүрсэл.",
  "Амралтын өдрийн төгс өглөө ямар байдаг вэ?",
  "Ямар жижиг зүйл чиний өдрийг сайхан болгодог вэ?",
  "Хүмүүс чиний тухай юуг буруу ойлгодог вэ?",
  "Хамт ямар амьтан тэжээмээр байна? Нэр нь?",
  "Энэ жил юуг эхэлж үзмээр байна?",
  "Цаг хугацаагаар аялбал хэзээ рүү явах вэ?",
  "Чи гуниглахаараа яадаг вэ? Би яаж туслах вэ?",
  "Өнөөдөр надад юунд баярлалаа гэж хэлмээр байна?",
];

/** Today's question. Both get the same one, and it does not come back until all were asked. */
export const questionFor = (pairId: string, dayKey: string): string =>
  QUESTIONS[(hash(pairId) + Math.round(Date.parse(`${dayKey}T00:00:00Z`) / 86_400_000)) % QUESTIONS.length];

export const STICKERS = [
  { id: "morning", emoji: "☀️", label: "Өглөөний мэнд" },
  { id: "hug", emoji: "🤗", label: "Тэврэлт" },
  { id: "miss", emoji: "🥺", label: "Санаж байна" },
  { id: "strong", emoji: "💪", label: "Чи чадна" },
  { id: "tea", emoji: "🍵", label: "Цай уу" },
  { id: "warm", emoji: "🧣", label: "Дулаан хувцасла" },
  { id: "cookie", emoji: "🍪", label: "Чамд жигнэмэг" },
  { id: "laugh", emoji: "😂", label: "Инээлгэ\u00ADчихлээ" },
  { id: "proud", emoji: "🏆", label: "Чамаар бахархаж байна" },
  { id: "night", emoji: "🌙", label: "Сайхан амраарай" },
] as const;
export const stickerById = (id: unknown) => STICKERS.find((s) => s.id === id);

export const PETS = [
  { id: "fox", name: "Үнэг" },
  { id: "manul", name: "Мануул" },
  { id: "marmot", name: "Тарвага" },
] as const;
export type PetKind = (typeof PETS)[number]["id"];
export const isPet = (id: unknown): id is PetKind => PETS.some((p) => p.id === id);

/** Days on which both did something, needed for each look of the pet: egg, baby, scarf, hat, crown. */
export const PET_STAGES = [0, 1, 7, 21, 50];
export function petStage(days: number): { stage: number; next: number | null } {
  const stage = PET_STAGES.findLastIndex((n) => days >= n);
  return { stage, next: PET_STAGES[stage + 1] ?? null };
}

/** Days worth a small party: every year on the date itself, the hundreds, and a few early ones. Days are "YYYY-MM-DD". */
export function milestoneOn(since: string, day: string): string | null {
  const n = Math.round((Date.parse(day) - Date.parse(since)) / 86_400_000);
  if (n <= 0) return null;
  if (isBirthdayOn(new Date(since), day)) return `${Number(day.slice(0, 4)) - Number(since.slice(0, 4))} жил`;
  return [7, 30, 50].includes(n) || (n <= 1000 && n % 100 === 0) ? `${n} хоног` : null;
}
export function nextMilestone(since: string, today: string): { name: string; left: number } {
  for (let left = 1; ; left++) {
    const name = milestoneOn(since, new Date(Date.parse(today) + left * 86_400_000).toISOString().slice(0, 10));
    if (name) return { name, left };
  }
}

/** Kilometres between two points on the globe */
export function kmBetween(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const s = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
}
export const kmText = (km: number): string => (km < 1 ? "1 км-ээс ойр" : km < 10 ? `${km.toFixed(1)} км` : `${Math.round(km).toLocaleString("en-US")} км`);

/** The nearest of an idea's places, or its first one when we do not know where the person is. */
export function placeOf(idea: DateIdea, here?: readonly [number, number] | null): { id: PlaceId; name: string; km: number | null; map: string } | null {
  if (!idea.places?.length) return null;
  const all = idea.places.map((id) => ({ id, name: PLACES[id].name, at: PLACES[id].at, km: here ? kmBetween(here, PLACES[id].at) : null }));
  const { at, ...best } = all.sort((a, b) => (a.km ?? 0) - (b.km ?? 0))[0];
  return { ...best, map: `https://www.openstreetmap.org/?mlat=${at[0]}&mlon=${at[1]}#map=17/${at[0]}/${at[1]}` };
}

/** Pair frames come in two halves. The one who asked wears the left one. */
export const isPairFrame = (value?: string | null): boolean => !!value?.startsWith("pair-");
export const pairFrameHalf = (value: string, side: "asker" | "partner"): string => `${value}-${side === "asker" ? "l" : "r"}`;
export const pairFrameBase = (value: string): string => value.replace(/-[lr]$/, "");
