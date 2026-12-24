import type { Pillar } from "@/lib/pillars";

// A paper that says what somebody did in one season. Safe for client and server.
//
// - Everybody gets one for a season in which at least CERT_FROM of their quests were approved, for free.
// - It says only what the app knows: how many quests, their planned length, on how many days, in which
//   directions. The player writes the name. The paper and the page behind its QR code both say so.
// - The numbers are frozen when it is made. A later one gets another code, so paper and page never differ.

/** A paper about two quests is not worth printing */
export const CERT_FROM = 5;
/** Letters and digits that nobody mixes up, long enough that nobody guesses one */
export const CERT_CODE = /^[A-Z2-9]{10}$/;
export const CERT_NAME = 60;

export interface CertificateFacts {
  quests: number;
  minutes: number;
  days: number;
  approvals: number;
  /** Quests and minutes by direction. Empty for the first season, when quests had no direction. */
  pillars: Partial<Record<Pillar, [quests: number, minutes: number]>>;
  /** Some quests had no planned length and count as 20 minutes */
  rough: boolean;
  firstAt: string;
  lastAt: string;
}

export interface CertificateInfo extends CertificateFacts {
  code: string;
  season: number;
  name: string;
  createdAt: string;
}

export interface CertificateSeason {
  season: number;
  /** The season that is still running: its numbers grow */
  running: boolean;
  facts: CertificateFacts;
  /** The newest paper of this season, when its numbers are still the same */
  made: CertificateInfo | null;
}

export type CertLang = "mn" | "en";
/** "2.5" hours, never more exact than the estimate behind it */
export const hoursOf = (minutes: number) => String(Math.round(minutes / 30) / 2);
/** "2026.06.05" for people here, "5 Jun 2026" for everybody else. The day is the one in Mongolia. */
export function certDay(iso: string, lang: CertLang): string {
  const day = new Date(Date.parse(iso) + 8 * 60 * 60 * 1000);
  return lang === "mn" ? day.toISOString().slice(0, 10).replaceAll("-", ".") : day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** The words of the paper and of the page that proves it. A number keeps its unit on the same line. */
export const CERT_TEXT = {
  mn: {
    title: "ГЭРЧИЛГЭЭ",
    /** The app calls out: move, create, help. A paper names what was done. */
    pillars: { MOVE: "Хөдөлгөөн", CREATE: "Бүтээл", CONNECT: "Харилцаа", KIND: "Сайн үйл", EXPLORE: "Нээлт" },
    season: (n: number) => `${n}-р улирал`,
    did: (f: CertificateFacts) => `бодит амьдрал дээр ${f.quests}\u00a0даалгавар биелүүлж, ойролцоогоор ${hoursOf(f.minutes)}\u00a0цагийг дэлгэцээс хол өнгөрөөсөн.`,
    count: (quests: number, minutes: number) => `${quests} даалгавар, ${hoursOf(minutes)} цаг`,
    numbers: ["даалгавар", "цаг, ойролцоогоор", "идэвхтэй өдөр"],
    small: (f: CertificateFacts) => [
      "Даалгавар бүрт зураг эсвэл бичлэг илгээсэн.",
      ...(f.approvals > 0 ? [`Бусад тоглогч ${f.approvals} удаа баталсан.`] : []),
      `Цаг бол төлөвлөсөн минутын нийлбэр${f.rough ? ", минутгүй хуучин даалгаврыг 20 минутаар тооцсон" : ""}.`,
      "Нэрийг тоглогч өөрөө бичсэн.",
    ].join(" "),
    made: (day: string) => `Олгосон: ${day}`,
    check: "Жинхэнэ эсэхийг шалгах",
  },
  en: {
    title: "CERTIFICATE",
    pillars: { MOVE: "Movement", CREATE: "Creativity", CONNECT: "Connection", KIND: "Good deeds", EXPLORE: "Discovery" },
    season: (n: number) => `Season ${n}`,
    did: (f: CertificateFacts) => `completed ${f.quests}\u00a0real-life challenges and spent about ${hoursOf(f.minutes)}\u00a0hours away from the screen.`,
    count: (quests: number, minutes: number) => `${quests} ${quests === 1 ? "challenge" : "challenges"}, ${hoursOf(minutes)} h`,
    numbers: ["challenges", "hours, estimated", "active days"],
    small: (f: CertificateFacts) => [
      "A photo or a video was sent for every challenge.",
      ...(f.approvals > 0 ? [`Other players approved them ${f.approvals} ${f.approvals === 1 ? "time" : "times"}.`] : []),
      `Hours are the planned minutes added up${f.rough ? "; older challenges without a planned length count as 20 minutes" : ""}.`,
      "The player wrote the name.",
    ].join(" "),
    made: (day: string) => `Issued on ${day}`,
    check: "Check that it is genuine",
  },
} as const;
