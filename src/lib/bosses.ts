import { EVENTS } from "@/lib/events";

/** The weekly bosses. Each one is a habit that keeps people on the phone. Safe for client and server. */
export type BossId = "SCROLL" | "PING" | "AUTOPLAY" | "LIKE" | "NEWYEAR" | "GUEST" | "CUPID";

export interface BossInfo {
  id: BossId;
  name: string;
  nameEn: string;
  line: string;
  /** Said when healthy, when hurt, and when nearly beaten */
  taunts: [string, string, string];
  /** Belongs to an event: a party cannot give it another name */
  special?: true;
}

export const BOSSES: BossInfo[] = [
  {
    id: "SCROLL",
    name: "СКРОЛЛ",
    nameEn: "The Scroll",
    line: "Дуусдаггүй лентээр хооллодог",
    taunts: ["Ганцхан видео үзчих. Ганцхан...", "Хөөе! Та нар гадаа гарчихсан юм уу?!", "Үгүй ээ... хэн ч скроллдохгүй байна..."],
  },
  {
    id: "PING",
    name: "ПИНГ",
    nameEn: "The Ping",
    line: "Анхаарал чинь түүний хоол",
    taunts: ["Динг! Динг! Намайг хараач!", "Яагаад намайг дуугүй болгоод байгаа юм?!", "Динг... дин... ди..."],
  },
  {
    id: "AUTOPLAY",
    name: "АВТОПЛЭЙ",
    nameEn: "The Autoplay",
    line: "Дараагийн анги 3, 2, 1...",
    taunts: ["Унтаж яах вэ. Дараагийнх нь эхэллээ.", "Зогсоо товчийг хэн дарав?!", "Төгсгөлийн... нэрс... гарч байна..."],
  },
  {
    id: "LIKE",
    name: "ЛАЙК",
    nameEn: "The Like",
    line: "Чамайг тоогоор хэмждэг",
    taunts: ["Хэдэн лайк авсан бэ? Дахиад шалга.", "Жинхэнэ найзууд лайк шиг биш гэж үү?!", "Нэг ч лайк... алга..."],
  },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The boss of a week. Everyone fights the same one. An event brings its own. */
export function bossOfWeek(weekKey: string): BossInfo {
  const event = EVENTS.find((e) => weekKey >= e.first && weekKey <= e.last);
  if (event) return event.boss;
  const week = Math.floor(Date.parse(`${weekKey}T00:00:00Z`) / WEEK_MS);
  return BOSSES[((week % BOSSES.length) + BOSSES.length) % BOSSES.length];
}

export function tauntFor(boss: BossInfo, hp: number, maxHp: number): string {
  const left = maxHp > 0 ? hp / maxHp : 0;
  return boss.taunts[left > 0.6 ? 0 : left > 0.25 ? 1 : 2];
}
