import { mongoliaDateKey } from "@/lib/mongolia-time";
import { CAPITAL, townsOf } from "@/lib/towns";
import { getWeather, type DayWeather } from "@/lib/weather";

const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
const SEASONS: Record<number, string> = {
  12: "өвөл", 1: "өвөл", 2: "өвөл", 3: "хавар", 4: "хавар", 5: "хавар",
  6: "зун", 7: "зун", 8: "зун", 9: "намар", 10: "намар", 11: "намар",
};

/** Days with a fixed date only. Lunar holidays such as Tsagaan Sar move every year and are not guessed. */
const DAYS: Record<string, string> = {
  "01-01": "Шинэ жилийн эхний өдөр",
  "02-14": "Валентины өдөр",
  "03-08": "Олон улсын эмэгтэйчүүдийн өдөр",
  "04-22": "Дэлхийн өдөр",
  "06-01": "Хүүхдийн баяр",
  "07-11": "Наадам",
  "07-12": "Наадам",
  "07-13": "Наадам",
  "09-01": "Хичээлийн шинэ жилийн эхний өдөр",
  "11-26": "Бүгд найрамдах улс тунхагласан өдөр",
  "12-29": "Тусгаар тогтнолын өдөр",
  "12-31": "Шинэ жилийн үдэш",
};

export interface DayContext {
  date: string;
  weekday: string;
  weekend: boolean;
  season: string;
  occasion: string | null;
  weather: DayWeather | null;
  /** No long outdoor quests today */
  harsh: boolean;
  /** Most of them live outside the capital */
  away?: boolean;
  /** They live in different towns and cannot meet today */
  apart?: boolean;
  /** Somebody lives in a town without city buses */
  noBus?: boolean;
}

export function isHarsh(weather: DayWeather | null, month: number): boolean {
  if (weather) return weather.max <= -15 || weather.max >= 33 || (weather.windy && weather.max < 0);
  return month === 12 || month === 1;
}

/**
 * The day of a group, by the towns that its people chose. The words go by the town where most of them live,
 * the care by the worst weather of all: nobody is sent out into -30° because the others have it warmer.
 */
export async function getDayContext(people: (string | null)[] = [], now = new Date()): Promise<DayContext> {
  const date = mongoliaDateKey(now);
  const month = Number(date.slice(5, 7));
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  const towns = townsOf(people);
  const forecasts = await Promise.all(towns.map((t) => getWeather(t)));
  let occasion = DAYS[date.slice(5)] ?? null;
  if (!occasion && month === 12 && Number(date.slice(8)) >= 20) occasion = "Шинэ жилийн өмнөх өдрүүд";
  return {
    date,
    weekday: WEEKDAYS[dow],
    weekend: dow === 0 || dow === 6,
    season: SEASONS[month],
    occasion,
    weather: forecasts[0],
    harsh: forecasts.some((weather) => isHarsh(weather, month)),
    away: towns[0] !== CAPITAL,
    apart: towns.length > 1,
    noBus: towns.some((t) => !t.buses),
  };
}

const SKY_MN = { clear: "цэлмэг", cloud: "үүлэрхэг", snow: "цастай", rain: "бороотой" } as const;

/** The day in words, for the AI prompt. */
export function describeDay(ctx: DayContext): string {
  const w = ctx.weather;
  return [
    `Огноо: ${ctx.date}, ${ctx.weekday} гараг (${ctx.weekend ? "амралтын өдөр" : "хичээлийн өдөр"}), ${ctx.season}.`,
    ctx.occasion ? `Онцлог: ${ctx.occasion}.` : null,
    w
      ? `${ctx.away ? "Аймгийн төвийн" : "Улаанбаатарын"} цаг агаар: ${w.min}°-аас ${w.max}°, ${SKY_MN[w.sky]}${w.windy ? ", салхитай" : ""}.`
      : null,
    ctx.away ? "Тоглогчид аймгийн төвд амьдардаг. Зөвхөн Улаанбаатарт байдаг газар, үйлчилгээг бүү дурд." : null,
    ctx.apart ? "Багийнхан өөр өөр хотод байгаа тул өнөөдөр уулзаж чадахгүй. Хүн бүр байгаа газраа хийж чадах quest зохио." : null,
    ctx.harsh
      ? "Гадаа удаан байхад аюултай. Гадаа хийх quest 10 минутаас хэтрэхгүй, дулаан хувцастай, хөдөлж байж хийнэ. Гадаа зогсоож, даартал эсвэл цантах хүртэл хүлээлгэж болохгүй."
      : null,
  ]
    .filter(Boolean)
    .join("\n");
}
