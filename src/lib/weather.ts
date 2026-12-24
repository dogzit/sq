import { mongoliaDateKey } from "@/lib/mongolia-time";
import { CAPITAL, type Town } from "@/lib/towns";

export type Sky = "clear" | "cloud" | "snow" | "rain";
export interface DayWeather {
  /** Coldest and warmest daytime temperature left today, whole °C */
  min: number;
  max: number;
  now: number;
  sky: Sky;
  windy: boolean;
}

// The forecast is for the centre of a town, never for a user's own position.
const urlFor = ([lat, lon]: Town["at"]) => `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`;

function skyFrom(symbol: string): Sky {
  if (/snow|sleet/.test(symbol)) return "snow";
  if (/rain|thunder/.test(symbol)) return "rain";
  if (/clear|fair/.test(symbol)) return "clear";
  return "cloud";
}

interface Entry {
  time: string;
  data: {
    instant: { details: { air_temperature: number; wind_speed: number } };
    next_1_hours?: { summary: { symbol_code: string } };
    next_6_hours?: { summary: { symbol_code: string } };
  };
}

export function readForecast(series: Entry[], now = new Date()): DayWeather | null {
  if (!series?.length) return null;
  const today = mongoliaDateKey(now);
  const daytime = series.filter((e) => {
    const t = new Date(e.time);
    const hour = (t.getUTCHours() + 8) % 24;
    return mongoliaDateKey(t) === today && hour >= 9 && hour <= 21;
  });
  const span = daytime.length ? daytime : series.slice(0, 6);
  const temps = span.map((e) => e.data.instant.details.air_temperature);
  const symbols = span.map((e) => (e.data.next_1_hours ?? e.data.next_6_hours)?.summary.symbol_code ?? "");
  const skies = symbols.map(skyFrom);
  const wet = skies.find((s) => s === "snow" || s === "rain");
  const clear = skies.filter((s) => s === "clear").length > skies.length / 2;
  return {
    min: Math.round(Math.min(...temps)),
    max: Math.round(Math.max(...temps)),
    now: Math.round(series[0].data.instant.details.air_temperature),
    sky: wet ?? (clear ? "clear" : "cloud"),
    windy: span.some((e) => e.data.instant.details.wind_speed >= 9),
  };
}

/** The morning job asks for the same few towns once per team. A service that is down costs one wait, not one per team. */
const KEEP_MS = 5 * 60_000;
const asked = new Map<string, { until: number; answer: Promise<DayWeather | null> }>();

/** Today's weather in a town, or null when the service does not answer. Data: MET Norway, CC BY 4.0. */
export function getWeather(town: Town = CAPITAL): Promise<DayWeather | null> {
  const known = asked.get(town.id);
  if (known && known.until > Date.now()) return known.answer;
  const answer = ask(town);
  asked.set(town.id, { until: Date.now() + KEEP_MS, answer });
  return answer;
}

async function ask(town: Town): Promise<DayWeather | null> {
  try {
    const res = await fetch(urlFor(town.at), {
      headers: { "User-Agent": process.env.WEATHER_USER_AGENT || "daily-quest-app/1.0" },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const body = await res.json();
    return readForecast(body?.properties?.timeseries);
  } catch {
    return null;
  }
}
