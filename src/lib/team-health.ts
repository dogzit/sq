// How a team is doing, in one word for the admins. The word follows from the numbers that stand next to it,
// so whoever doubts it can count again. Safe for client and server.

/** In the order in which they stand next to each other in the coloured bar: neighbours are easy to tell apart. */
export const HEALTHS = ["GOOD", "SOME", "NEW", "ALONE", "QUIET", "CLOSED"] as const;
export type Health = (typeof HEALTHS)[number];

/** Only what happened in this many days counts */
export const HEALTH_DAYS = 7;

export const HEALTH_WORDS: Record<Health, { name: string; rule: string }> = {
  GOOD: { name: "Сайн", rule: "Гишүүдийн тал, эсвэл түүнээс олон нь сүүлийн 7 хоногт quest хийсэн." },
  SOME: { name: "Дунд", rule: "Сүүлийн 7 хоногт quest хийсэн хүн бий, гэхдээ гишүүдийн талд хүрээгүй." },
  NEW: { name: "Шинэ", rule: "Үүсээд 7 хоноогүй, quest хараахан хийгээгүй." },
  ALONE: { name: "Ганцаараа", rule: "Ганц гишүүнтэй. Зургийг нь батлах хүн алга, найзаа урих хэрэгтэй." },
  QUIET: { name: "Чимээгүй", rule: "Сүүлийн 7 хоногт хэн ч quest хийгээгүй." },
  CLOSED: { name: "Хаагдсан", rule: "Сүүлчийн гишүүн нь, ангийн бол сүүлчийн багш нь гарсан." },
};

/** `doers` are the members who sent at least one photo to a quest of the team in these days, and it was not refused. */
export function healthOf(team: { isActive: boolean; createdAt: Date; members: number; doers: number }, now = new Date()): Health {
  if (!team.isActive) return "CLOSED";
  if (team.members < 2) return "ALONE";
  if (team.doers === 0) return now.getTime() - team.createdAt.getTime() < HEALTH_DAYS * 86_400_000 ? "NEW" : "QUIET";
  return team.doers * 2 >= team.members ? "GOOD" : "SOME";
}
