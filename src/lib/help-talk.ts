import type { HolidayId } from "@/lib/holidays";
import { hash } from "@/lib/utils";

// What Мэргэн says on the help page. Safe for client and server.
// In the story of Эрхий мэргэн an archer missed one arrow and became a marmot. «Ичих» is both to be shy and to sleep through the winter.

/** The first words stand in the HTML of the page, so they fit every day */
export const HELLO = "Асуухаас бүү ич. Ичих бол миний ажил.";

const ALWAYS = [
  "Намайг олчихлоо! Дахиад нэг нуугдъя.",
  "Домогт намайг нэг сум алдаад тарвага болсон гэдэг. Хариулт бол алдахгүй.",
  "Латинаар бичиж болно: «nuuts ug». Монгол хэлний багшид хэлэхгүй ээ.",
  "Миний нүхэнд интернэт байхгүй. Тэгсэн мөртлөө нэг ч удаа уйдаагүй.",
  "Босс намайг скроллдуулах гэж үзсэн. Миний хуруу хэтэрхий богино байсан.",
  // Real marmots can carry the plague: nobody should come near one
  "Гадаа тарвага харвал холоос даллаарай. Ойртож, барьж болохгүй шүү.",
  "Юу асуухаа мэдэхгүй байвал шагай хая. Юу буухыг би ч мэдэхгүй.",
  "Нууц хэлье: энэ хуудсыг би өөрөө ч дуустал нь уншаагүй.",
  "Хариулт алга уу? Хамгийн доороос бидэнд бич. Хүн уншина, тарвага биш.",
];
const WINTER = "Өвөл би ичээндээ унтаж байх ёстой юм. Чамаас болоод сэрүүн байна.";
const SUMMER = "Зун бол миний улирал. Чи яагаад гадаа гараагүй байгаа юм бэ?";
const MORNING = "Өглөөний мэнд! Би өглөө бүр гараад наранд зогсдог. Чи ч бас үзээрэй.";
const LATE = "Орой болжээ. Хариултаа аваад унтаарай. Би манаж сууя.";
const DAYS: Record<HolidayId, string> = {
  newyear: "Шинэ жилийн мэнд! Лууван бүү авчраарай. Тэр бол цасан хүний хамар.",
  tsagaansar: "Амар байна уу? Би гурван бууз идээд нүхэндээ багтахаа больсон.",
  heart: "Зүрхэн баяр! Сайхан үг хэлэх шалтаг хайж байсан бол энэ байна.",
  women: "Эмэгтэйчүүдийн баярын мэнд! Ээждээ цай аягалж өгөөрэй.",
  men: "Цэргийн баярын мэнд! Аавтайгаа ууланд гараарай. Би тэнд бий.",
  laugh: "Өнөөдөр 4 сарын 1. Миний хэлсэн бүхэн үнэн. Магадгүй.",
  children: "Хүүхдийн баяр! Өнөөдөр асуулт асуух биш, гадаа тоглох өдөр шүү дээ.",
  naadam: "Сайхан наадаарай! Намайг сур харваанд бүү урь. Эмзэг сэдэв.",
  youth: "Залуучуудын өдрийн мэнд! Өвөө, эмээ ч бас нэг удаа залуу байсан.",
  school: "Есдүгээр сарын 1! Цүнхэндээ нэг сайн асуулт хийж яваарай.",
  halloween: "Бөө! Айсан уу? Би өдөр бүр ингэж гарч ирдэг.",
  pride: "Монгол бахархлын өдрийн мэнд! «Монгол» гэхэд л нуруу тэгширдэг.",
  birthday: "Төрсөн өдрийн мэнд! Лааг чинь би үлээхгүй ээ. Урд шүд саад болно.",
};

/** Everything he says today, what belongs to this day and hour first. The hour and the month are those of Mongolia. His box has room for two lines. */
export function talkOf({ hour, month, holiday }: { hour: number; month: number; holiday?: HolidayId | null }): string[] {
  const now = [
    holiday && DAYS[holiday],
    hour >= 22 || hour < 5 ? LATE : hour < 10 ? MORNING : null,
    // Marmots sleep from October to March
    month >= 10 || month <= 3 ? WINTER : month >= 6 && month <= 8 ? SUMMER : null,
  ].filter((x): x is string => !!x);
  return [HELLO, ALWAYS[0], ...now, ...ALWAYS.slice(1)];
}

/** What he digs up where no answer was */
const DUG = [
  { emoji: "🧦", words: "Энд алга. Харин ганц оймс олдлоо. Нөгөөх нь хэнд байна вэ?" },
  { emoji: "🔑", words: "Энд алга. Харин нэг түлхүүр олдлоо. Юу онгойлгодгийг нь мэдэхгүй." },
  { emoji: "🧩", words: "Энд алга. Харин пазлын сүүлчийн хэсэг олдлоо. Хэн нэгэн үүнийг удаан хайсан байх." },
  { emoji: "🥄", words: "Энд алга. Харин нэг халбага олдлоо. Гуанзных бололтой." },
  { emoji: "🧤", words: "Энд алга. Харин ганц бээлий олдлоо. Даарсан хүн нь ирээд авна биз." },
  { emoji: "🪙", words: "Энд алга. Харин хуучин зоос олдлоо. Манай дэлгүүрт хүчингүй." },
];
/** The first letters decide, so the thing stays the same while somebody is still typing */
export const dugFor = (query: string) => DUG[hash(query.trim().toLowerCase().slice(0, 2)) % DUG.length];

export const foundWords = (count: number, near: boolean): string =>
  near
    ? `Яг тийм нь алга. Гэхдээ төстэй ${count} хариулт байна.`
    : count === 1
      ? "Яг нэг хариулт байна. Энэ мөн үү?"
      : `${count} хариулт олчихлоо.`;
