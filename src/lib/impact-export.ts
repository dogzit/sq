import { mongoliaWeekKey } from "@/lib/mongolia-time";
import { PILLARS, type Pillar } from "@/lib/pillars";
import { MIN_GROUP, type DoneQuest } from "@/lib/impact";

type Pulse = { week: string; _avg: { connected: number | null; outsideDays: number | null; screenHours: number | null }; _count: { _all: number; screenHours: number } };

/** One row per week with activity. Survey averages stay empty until MIN_GROUP people answered. */
export function weeklyRows(done: DoneQuest[], pulses: Pulse[]) {
  const weeks = new Map<string, { quests: number; people: Set<string>; friendApproved: number; minutes: number; pillars: Record<string, number> }>();
  for (const s of done) {
    const key = mongoliaWeekKey(s.at);
    const w = weeks.get(key) ?? { quests: 0, people: new Set<string>(), friendApproved: 0, minutes: 0, pillars: {} };
    w.quests++;
    w.people.add(s.userId);
    w.minutes += s.minutes;
    if (s.team && s.approveCount > 0) w.friendApproved++;
    if (s.pillar) w.pillars[s.pillar] = (w.pillars[s.pillar] ?? 0) + 1;
    weeks.set(key, w);
  }
  const byWeek = new Map(pulses.map((p) => [p.week, p]));
  const round = (n: number | null) => (n === null ? "" : Math.round(n * 10) / 10);

  return [...new Set([...weeks.keys(), ...byWeek.keys()])].sort().map((week) => {
    const w = weeks.get(week);
    const p = byWeek.get(week);
    const enough = !!p && p._count._all >= MIN_GROUP;
    return {
      week,
      approved_quests: w?.quests ?? 0,
      active_people: w?.people.size ?? 0,
      approved_by_a_friend: w?.friendApproved ?? 0,
      estimated_hours: Math.round(((w?.minutes ?? 0) / 60) * 10) / 10,
      ...(Object.fromEntries(PILLARS.map((x) => [x.toLowerCase(), w?.pillars[x] ?? 0])) as Record<Lowercase<Pillar>, number>),
      survey_answers: p?._count._all ?? 0,
      avg_felt_connected_1_to_5: enough ? round(p._avg.connected) : "",
      avg_days_outside: enough ? round(p._avg.outsideDays) : "",
      screen_answers: p?._count.screenHours ?? 0,
      avg_screen_hours_a_day: p && p._count.screenHours >= MIN_GROUP ? round(p._avg.screenHours) : "",
    };
  });
}

const COLUMNS = [
  "week", "approved_quests", "active_people", "approved_by_a_friend", "estimated_hours",
  "move", "create", "connect", "kind", "explore",
  "survey_answers", "avg_felt_connected_1_to_5", "avg_days_outside", "screen_answers", "avg_screen_hours_a_day",
] as const;

export function toCsv(rows: ReturnType<typeof weeklyRows>): string {
  return [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => r[c]).join(","))].join("\n") + "\n";
}
