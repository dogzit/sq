import { mongoliaDateKey } from "@/lib/mongolia-time";

// The days for which the whole app dresses up: its colours, what falls from the sky, the string under the top bar
// and a friend who comes along. Safe for client and server.

export type HolidayId = "newyear" | "tsagaansar" | "heart" | "women" | "men" | "laugh" | "children" | "naadam" | "youth" | "school" | "halloween" | "pride" | "birthday";

export interface Holiday {
  id: HolidayId;
  name: string;
  /** Stands big on its card and on a greeting */
  wish: string;
  /** The friend of the day, and what it says when somebody presses it */
  friend: string;
  says: string[];
  /** Something to do with people, away from the screen */
  idea: string;
  /** Sentences for a greeting that somebody can take as they are */
  wishes: string[];
  /** The sky behind the friend, from top to bottom. White words stand on it. */
  sky: [string, string];
}

/** In the order of the year */
export const HOLIDAYS: Holiday[] = [
  {
    id: "newyear",
    name: "Шинэ жил",
    wish: "Шинэ жилийн мэнд!",
    friend: "Цасан хүн",
    says: ["Сайн уу! Намайг хийсэнд баярлалаа.", "Гадаа гарвал миний ах дүүс бий.", "Луувангийг минь битгий идээрэй!", "Надад халуун цай битгий өгөөрэй.", "Даарч байвал малгайгаа өмс. Надад бол байгаа."],
    idea: "Гадаа цас байвал жинхэнэ цасан хүн хий. Нэг цагийн дараа гудамж тэр чигээрээ инээмсэглэнэ.",
    wishes: ["Шинэ жилд утсаа бага барьж, найзуудтайгаа их уулзаарай!", "Энэ жил хамт инээсэн өдөр бүрт баярлалаа. Ирэх жил бүр ч олон болоосой!", "Эрүүл энх, инээд хөөр, адал явдлаар дүүрэн жил болоосой!"],
    sky: ["#0B2350", "#3B78C4"],
  },
  {
    id: "tsagaansar",
    name: "Цагаан сар",
    wish: "Сар шинийн мэнд!",
    friend: "Инээдэг бууз",
    says: ["Амар байна уу? Сайхан шинэлж байна уу?", "Намайг идэхээсээ өмнө золгоорой!", "Арван буузны дараа арван суниалт!", "Эмээгийн чимхсэн бууз хамгийн амттай."],
    idea: "Ахмад хүнтэй золгохдоо утсаа халаасандаа хий. Тэр үед яриа нь илүү урт, илүү сонирхолтой болдог.",
    wishes: ["Амар байна уу? Сар шинэдээ сайхан шинэлээрэй!", "Даага далантай, бяруу булчинтай, сүрэг мал тарган, тавтай сайхан шинэлж байна уу?", "Урт насалж, удаан жаргаарай. Таны буузыг санаж байна!"],
    sky: ["#0C3A78", "#2E86D8"],
  },
  {
    id: "heart",
    name: "Валентин",
    wish: "Чамд хайртай!",
    friend: "Захидал",
    says: ["Намайг гараар бичсэн. Хуулаагүй шүү!", "Ээж, аав, найздаа ч захидал бичиж болно.", "Зүрх илгээхийн оронд нэг өгүүлбэр бич."],
    idea: "Нэг хүндээ гараар захидал бич. Мессеж мартагддаг, захидал хадгалагддаг.",
    wishes: ["Чи байгаа болохоор миний өдөр гоё.", "Чиний инээд бол миний хамгийн дуртай чимээ.", "Найз минь, чамайг байгаад баярладаг шүү."],
    sky: ["#5B0F45", "#D93D7D"],
  },
  {
    id: "women",
    name: "Эмэгтэйчүүдийн баяр",
    wish: "Найман мартын мэнд!",
    friend: "Алтанзул",
    says: ["Ээж, эмээ, эгч, багш: бүгдэд нь мэнд хүргээрэй!", "Цэцэг гандана. Тусалсан чинь гандахгүй.", "Өнөөдөр аягыг чи угаа."],
    idea: "Ээжийнхээ нэг ажлыг хэлүүлэлгүй хий. Цэцгээс ч удаан санагдана.",
    wishes: ["Ээж минь, та бол миний хамгийн анхны баатар.", "Эмээ минь, таны халуун цай, дулаан гарт баярлалаа.", "Багш минь, тэвчээр, инээмсэглэлд тань баярлалаа."],
    sky: ["#6B2A78", "#F2799B"],
  },
  {
    id: "men",
    name: "Цэргийн баяр",
    wish: "Баярын мэнд!",
    friend: "Шилдэг медаль",
    says: ["Аав, ах, өвөөдөө намайг зүүж өгөөрэй!", "Хамгийн хүчтэй хүн бол тусалдаг хүн.", "Зоригтой байна гэдэг айхгүй байхыг хэлдэггүй."],
    idea: "Аав, өвөөгөөсөө залуудаа хийсэн хамгийн зоригтой зүйлийг нь асуу. Утсаа тавиад, эхнээс нь дуустал сонс.",
    wishes: ["Аав минь, та бол миний хамгийн найдвартай хүн.", "Өвөө минь, таны түүхүүдийг сонсох дуртай.", "Ах минь, намайг үргэлж хамгаалдагт баярлалаа."],
    sky: ["#0B2E4F", "#2F8FB5"],
  },
  {
    id: "laugh",
    name: "Инээдмийн өдөр",
    wish: "Инээдмийн өдрийн мэнд!",
    friend: "Алиа",
    says: ["Бүх юм дээшээ нисээд байна! Эсвэл чи толгой дээрээ зогсоод байна уу?", "Миний хамрыг битгий дараарай. Өө, дарчихлаа!", "Хоёулаа инээвэл л тоглоом. Ганцаараа инээвэл биш."],
    idea: "Хэнийг ч гомдоохгүй нэг тоглоом хий. Хоёулаа инээвэл чи хожсон.",
    wishes: ["Уяа чинь тайлагдчихаж! Үгүй ээ, тоглож байна.", "Чиний инээд хамгийн халдвартай нь. Битгий эдгээрэй!", "Өнөөдөр даалгавар байхгүй гэнэ. За за, 4-р сарын 1 шүү дээ."],
    sky: ["#7A2BC4", "#FF8A3D"],
  },
  {
    id: "children",
    name: "Хүүхдийн баяр",
    wish: "Хүүхдийн баярын мэнд!",
    friend: "Бөмбөлөг",
    says: ["Утаснаас минь сайн бариарай, нисчихнэ шүү!", "Том хүмүүс ч хүүхэд байсан. Заримдаа сануулаарай.", "Гадаа гарах уу? Би бэлэн!"],
    idea: "Дүүтэйгээ нэг цаг гадаа тогло. Дүрмийг нь дүү чинь зохиог.",
    wishes: ["Хэзээ ч бүрэн том болчихоогүй яваарай!", "Чиний инээд манай гэрийн хамгийн гоё дуу.", "Өнөөдөр зайрмаг хоёр ширхэг идэж болно."],
    sky: ["#0E5FB0", "#4CC3E8"],
  },
  {
    id: "naadam",
    name: "Наадам",
    wish: "Сайхан наадаарай!",
    friend: "Хуушуур",
    says: ["Халуун шүү! Үлээгээд ид.", "Арван хуушуур идсэн хүн начин цолтой.", "Наадмыг утсаараа биш, нүдээрээ үз."],
    idea: "Утсаа халаасандаа хийгээд нэг барилдааныг эхнээс нь дуустал нүдээрээ үз. Дэргэдэх хүнээсээ хэнийг дэмждэгийг нь асуу.",
    wishes: ["Сайхан наадаарай! Хуушуур халуун, инээд их байг.", "Хурдан морины тоос шиг өндөр хийморьтой яваарай!", "Ирэх наадмыг ч хамт үзье!"],
    sky: ["#0B5F8F", "#3FB58A"],
  },
  {
    id: "youth",
    name: "Залуучуудын өдөр",
    wish: "Залуучуудын өдрийн мэнд!",
    friend: "Кассет",
    says: ["Намайг эргүүлж сонсдог байсан. Аав ээжээсээ асуу!", "Чанга дууг хамт сонсвол илүү гоё.", "Өнөөдөр чиний өдөр. Гараад ир!"],
    idea: "Гурван найзтайгаа уулз. Хүн бүр нэг дуу сонгоод, яагаад дуртайгаа ярь.",
    wishes: ["Залуу нас нэг л удаа. Хамт өнгөрөөе!", "Мөрөөдөл чинь утасны чинь дэлгэцээс том байг.", "Чи юуг ч сурч чадна. Би харсан шүү дээ."],
    sky: ["#2A1A7A", "#C2409C"],
  },
  {
    id: "school",
    name: "Хичээлийн шинэ жил",
    wish: "Хичээлийн шинэ жилийн мэнд!",
    friend: "Харандаа",
    says: ["Намайг цэнэглэх хэрэггүй. Үзүүрлэхэд л болно.", "Алдвал зүгээр. Миний ар талд баллуур бий.", "Шинэ хүүхэдтэй хамгийн түрүүнд мэндэл!"],
    idea: "Ангийнхаа шинэ хүүхэдтэй хамгийн түрүүнд мэндэл. Тэр өдрийг удаан санадаг.",
    wishes: ["Шинэ дэвтэр, шинэ найз, шинэ адал явдал!", "Энэ жил дүн чинь ч, унтах цаг чинь ч сайн байг.", "Багш минь, шинэ жилдээ амжилт хүсье!"],
    sky: ["#7A2E12", "#F29A3D"],
  },
  {
    id: "halloween",
    name: "Хэллоуин",
    wish: "Аймшигтай сайхан шөнө!",
    friend: "Сүнс",
    says: ["Бөөө! Айсан уу? Би ч бас айчихлаа.", "Хамгийн аймшигтай нь: цэнэг 3 хувь.", "Чихрээ хуваавал хоёулаа амттай."],
    idea: "Гэрлээ унтраагаад гар чийдэнгээр ээлжлэн аймшигтай түүх ярь. Хамгийн түрүүнд инээсэн нь хожигдоно.",
    wishes: ["Чихрээ хуваа, үгүй бол чиний сүүдэр чамайг мартчихна!", "Чамаас өөр хэн ч намайг ингэж айлгадаггүй. Сайн утгаараа!", "Орон доор чинь хэн ч алга. Би шалгасан."],
    sky: ["#1B0B33", "#7A3BB5"],
  },
  {
    id: "pride",
    name: "Монгол бахархал",
    wish: "Баярын мэнд, Монгол минь!",
    friend: "Гэр",
    says: ["Миний хаалга үргэлж нээлттэй.", "Таван хошуу мал юу вэ? Хонь, ямаа, үхэр, адуу, тэмээ!", "Хэн ирсэн ч эхлээд цай."],
    idea: "Ахмад хүнээс чиний мэдэхгүй нэг монгол үг, нэг үлгэр сур. Маргааш нь өөр хүнд дамжуул.",
    wishes: ["Уудам талын салхи шиг чөлөөтэй яваарай!", "Нутгийн минь тэнгэр цэлмэг, сэтгэл чинь уужим байг.", "Монголоороо, хэлээрээ, бие биеэрээ бахархъя!"],
    sky: ["#12284F", "#C77B3B"],
  },
  {
    id: "birthday",
    name: "Төрсөн өдөр",
    wish: "Төрсөн өдрийн мэнд!",
    friend: "Бялуу",
    says: ["Лаагаа үлээхээсээ өмнө хүслээ бодоорой!", "Өнөөдөр бүгд чиний талд.", "Хамгийн том хэсгийг нь чи ид."],
    idea: "Өнөөдөр хүмүүст мессежээр биш, нүүр тулж баярлалаа гэж хэл.",
    wishes: ["Өнөөдөр чиний өдөр. Хамгийн том хэсгийг нь чи ид!", "Дахиад нэг жил хамт инээнэ шүү.", "Хүсэл чинь биелэг. Биелэхэд нь би туслая!"],
    sky: ["#4B1D8F", "#E0559A"],
  },
];

export const holidayById = (id: unknown): Holiday | null => HOLIDAYS.find((h) => h.id === id) ?? null;

/**
 * The app is dressed from the first to the last of these days. A line without a year comes back every year.
 * The moon moves Tsagaan Sar, and calendars do not agree on it: look at its next line every January. Where two lines meet, the first one wins.
 */
export const SEASONS: [id: HolidayId, first: string, last: string][] = [
  ["newyear", "12-15", "01-07"],
  ["tsagaansar", "2027-02-01", "2027-02-10"],
  ["tsagaansar", "2028-02-20", "2028-02-29"],
  ["tsagaansar", "2029-02-08", "2029-02-17"],
  ["tsagaansar", "2030-01-29", "2030-02-07"],
  ["heart", "02-11", "02-14"],
  ["women", "03-05", "03-08"],
  ["men", "03-16", "03-18"],
  ["laugh", "04-01", "04-01"],
  ["children", "05-30", "06-01"],
  ["naadam", "07-08", "07-15"],
  ["youth", "08-24", "08-25"],
  ["school", "08-30", "09-05"],
  ["halloween", "10-28", "10-31"],
  ["pride", "11-24", "11-30"],
];

/** The day itself. For Tsagaan Sar the first day of the new moon, as most calendars have it. */
const DAYS: Record<Exclude<HolidayId, "birthday" | "tsagaansar">, string> = {
  newyear: "12-31", heart: "02-14", women: "03-08", men: "03-18", laugh: "04-01", children: "06-01", naadam: "07-11", youth: "08-25", school: "09-01", halloween: "10-31", pride: "11-26",
};
const MOON_DAYS = ["2027-02-07", "2028-02-26", "2029-02-14", "2030-02-03"];

const within = (key: string, first: string, last: string) => {
  const day = first.length > 5 ? key : key.slice(5);
  return first <= last ? day >= first && day <= last : day >= first || day <= last;
};

/** What the app wears on this day. `birthday` is the "MM-DD" of the person who looks at it. */
export function holidayOn(dateKey: string, birthday?: string | null): HolidayId | null {
  if (birthday && dateKey.slice(5) === birthday) return "birthday";
  return SEASONS.find(([, first, last]) => within(dateKey, first, last))?.[0] ?? null;
}

/** Where a person keeps what they chose, on their own device */
export const KEEP = { off: "holiday-off", birthday: "holiday-birthday", trying: "holiday-trying" } as const;

/**
 * The same choice as `holidayOn`, for the head of the page. The HTML may be weeks old, and the colours have to be right before the first paint.
 * A test compares both for every day of some years.
 */
export const HOLIDAY_SCRIPT = `
(function(){
  try {
    var id = sessionStorage.getItem('${KEEP.trying}');
    if (!id && !localStorage.getItem('${KEEP.off}')) {
      var key = new Date(Date.now() + 288e5).toISOString().slice(0, 10), day = key.slice(5);
      if (day === localStorage.getItem('${KEEP.birthday}')) id = 'birthday';
      else ${JSON.stringify(SEASONS)}.some(function(s) {
        var now = s[1].length > 5 ? key : day;
        return (s[1] <= s[2] ? now >= s[1] && now <= s[2] : now >= s[1] || now <= s[2]) && (id = s[0]);
      });
    }
    if (id) document.documentElement.dataset.holiday = id;
  } catch(e) {}
})();
`;

export interface NextDay {
  /** "YYYY-MM-DD" */
  date: string;
  left: number;
  /** Calendars do not agree on this one */
  about: boolean;
}

/** The next time this day comes, today included. Null when nobody knows it yet. */
export function nextDay(id: HolidayId, birthday?: string | null, today = mongoliaDateKey()): NextDay | null {
  const year = Number(today.slice(0, 4));
  const every = id === "birthday" ? birthday : id === "tsagaansar" ? null : DAYS[id];
  const dates = id === "tsagaansar" ? MOON_DAYS : every ? [year, year + 1].map((y) => `${y}-${every}`) : [];
  const date = dates.find((d) => d >= today);
  if (!date) return null;
  return { date, left: Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000), about: id === "tsagaansar" };
}

/** The "MM-DD" on which a birthday is kept in that year: the 29th of February falls on the 28th in most of them. */
export function birthdayKey(birthDate: string | Date | null | undefined, year = Number(mongoliaDateKey().slice(0, 4))): string | null {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (isNaN(born.getTime())) return null;
  const key = born.toISOString().slice(5, 10);
  return key === "02-29" && new Date(Date.UTC(year, 1, 29)).getUTCMonth() !== 1 ? "02-28" : key;
}

export interface Coming {
  holiday: Holiday;
  /** The app is dressed for it now */
  now: boolean;
  next: NextDay | null;
}

/** All holidays, the nearest one first */
export function comingHolidays(birthday?: string | null, today = mongoliaDateKey()): Coming[] {
  const worn = holidayOn(today, birthday);
  return HOLIDAYS.map((holiday) => ({ holiday, now: holiday.id === worn, next: nextDay(holiday.id, birthday, today) })).sort(
    (a, b) => Number(b.now) - Number(a.now) || (a.next?.left ?? 9999) - (b.next?.left ?? 9999),
  );
}

/** When it is, in a few words. A day that is far away has its date. Null when nobody knows it. */
export function whenIs({ now, next }: Coming): string | null {
  // The day itself is over, but its dress still hangs
  if (now && (!next || next.left > 60)) return "Одоо";
  if (!next) return null;
  if (next.left === 0) return "Өнөөдөр";
  if (next.left > 60) return `${Number(next.date.slice(5, 7))}-р сарын ${Number(next.date.slice(8))}`;
  return next.left === 1 ? "Маргааш" : `${next.about ? "Ойролцоогоор " : ""}${next.left} хоногийн дараа`;
}
