import { mongoliaDateKey } from "@/lib/mongolia-time";

export type Sky = "clear" | "cloud" | "snow" | "rain";
export interface DayWeather {
  /** Coldest and warmest daytime temperature left today, whole °C */
  min: number;
  max: number;
  now: number;
  sky: Sky;
  windy: boolean;
}

// Ulaanbaatar. The forecast is for the city, never for a user's own position.
const LAT = "47.92";
const LON = "106.92";
const URL = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${LAT}&lon=${LON}`;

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

/** Today's weather in Ulaanbaatar, or null when the service does not answer. Data: MET Norway, CC BY 4.0. */
export async function getWeather(): Promise<DayWeather | null> {
  try {
    const res = await fetch(URL, {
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
