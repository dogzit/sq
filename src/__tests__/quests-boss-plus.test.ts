import { afterEach, describe, expect, it, vi } from "vitest";
import { generateQuests, keepGood, rewardFor, withCare } from "@/lib/ai-quest";
import { bossMaxHp } from "@/lib/boss";
import { bossOfWeek, BOSSES } from "@/lib/bosses";
import { CLASS_QUESTS } from "@/lib/class-quests";
import { FAMILY_QUESTS } from "@/lib/family-quests";
import { MIN_GROUP, weeksToShow, whoStayed } from "@/lib/impact";
import { toCsv, weeklyRows } from "@/lib/impact-export";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { quotaWindow } from "@/lib/personal-quest";
import { PILLARS } from "@/lib/pillars";
import { BOSS_LOOKS, dressBoss, FREE_MINUTES, isAccent, isBossLook, isMood, isProduct, isQuestTheme, MOODS, type Mood } from "@/lib/plans";
import { coversAmount, tokenExpiry } from "@/lib/qpay";
import { isHarsh } from "@/lib/quest-context";
import { pickFromPool, QUEST_POOL } from "@/lib/quest-pool";
import { mediaOf } from "@/lib/user-media";
import { readForecast } from "@/lib/weather";

afterEach(() => vi.unstubAllEnvs());

describe("game week", () => {
  it("starts on Monday at midnight in Mongolia", () => {
    expect(mongoliaWeekKey(new Date("2026-12-20T15:59:59Z"))).toBe("2026-12-14"); // Sunday 23:59
    expect(mongoliaWeekKey(new Date("2026-12-20T16:00:00Z"))).toBe("2026-12-21"); // Monday 00:00
    expect(weekBounds("2026-12-21")).toEqual({
      start: new Date("2026-12-20T16:00:00Z"),
      end: new Date("2026-12-27T16:00:00Z"),
    });
  });

  it("gives every week the next boss", () => {
    const four = ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"].map((w) => bossOfWeek(w).id);
    expect(new Set(four).size).toBe(BOSSES.length);
    // The week of the New Year event is taken by its own boss, and then the row goes on
    expect(bossOfWeek("2026-12-28").id).toBe("NEWYEAR");
    expect(bossOfWeek("2027-01-04").id).toBe(four[1]);
  });
});

describe("boss", () => {
  it("grows with the group and never gets too easy", () => {
    expect([1, 2, 3, 10].map((n) => bossMaxHp(n))).toEqual([600, 600, 900, 3000]);
    expect([3, 10, 40].map((n) => bossMaxHp(n, "CLASSROOM"))).toEqual([600, 1500, 6000]);
  });

  it("changes its name only when the party picked a known look", () => {
    const boss = bossOfWeek("2026-12-21");
    expect(dressBoss(boss, "monday")).toMatchObject({ id: boss.id, name: BOSS_LOOKS.monday.name });
    for (const look of [null, undefined, "", "Бат", "__proto__", "toString"]) expect(dressBoss(boss, look)).toBe(boss);
    const guest = bossOfWeek("2026-12-28");
    expect(dressBoss(guest, "monday")).toBe(guest);
  });
});

describe("quests that suit the day", () => {
  const raw = (over: object = {}) => ({
    title: "🧊 Нэг",
    description: "Хангалттай урт тайлбар байна.",
    pillar: "MOVE" as const,
    difficulty: "EASY" as const,
    minutes: 20,
    outdoor: false,
    bonusClass: "NONE" as const,
    ...over,
  });

  it("drops unsafe, empty, repeated and too cold answers", () => {
    const list = [
      raw(),
      raw(),
      raw({ title: "Хоёр", description: "богино" }),
      raw({ title: "Гурав", description: "Найзтайгаа архи уугаад зургаа ав." }),
      raw({ title: "Дөрөв", outdoor: true }),
      raw({ title: "Хуучин" }),
    ];
    expect(keepGood(list, { harsh: true }, ["хуучин "]).map((q) => q.title)).toEqual(["🧊 Нэг"]);
    expect(keepGood([raw({ outdoor: true })], { harsh: false })).toHaveLength(1);
  });

  it("never lets a cold day become a contest of who stands it longest", () => {
    const cold = raw({ outdoor: true, minutes: 10, description: "Гадаа зогсоод хэн нь хамгийн тэсвэртэй вэ гэдгээ шалга." });
    expect(keepGood([cold], { harsh: true })).toHaveLength(0);
    // Written by the AI on 24 December 2026, at -28 degrees
    const frozen = raw({ outdoor: true, minutes: 5, description: "Гадаа гарч өвлийн жаврыг мэдрэн үсээ цанттал 5 минут зогс." });
    expect(keepGood([frozen], { harsh: true })).toHaveLength(0);
    expect(keepGood([raw({ outdoor: true, minutes: 10 })], { harsh: true })).toHaveLength(1);
    const say = (outdoor: boolean, harsh: boolean) => withCare(raw({ outdoor }), { harsh, season: "өвөл" }).description;
    expect(say(true, true)).toMatch(/Малгай, бээлийгээ өмсөөрэй\.$/);
    expect([say(false, true), say(true, false)].join()).not.toMatch(/бээлий/);
  });

  it("pays by difficulty, then by time, inside fixed limits", () => {
    expect(rewardFor("EASY", 0).xp).toBeGreaterThanOrEqual(30);
    expect(rewardFor("EASY", 60).xp).toBeLessThan(rewardFor("MEDIUM", 5).xp);
    expect(rewardFor("LEGENDARY", 9999)).toEqual({ xp: 300, coins: 100 });
  });

  it("always finds a personal quest that fits the time and needs no group", () => {
    for (const mood of Object.keys(MOODS) as Mood[]) {
      for (const maxMinutes of FREE_MINUTES) {
        for (let i = 0; i < 20; i++) {
          const [q] = pickFromPool(1, { harsh: true, season: "өвөл", solo: true, maxMinutes, pillars: [...MOODS[mood].pillars] });
          expect(q.minutes).toBeLessThanOrEqual(maxMinutes);
          expect(q.difficulty).not.toBe("LEGENDARY");
        }
      }
    }
  });

  it("mixes pillars and leaves snow out of the summer", () => {
    for (let i = 0; i < 20; i++) {
      const five = pickFromPool(5, { season: "зун" });
      expect(new Set(five.map((q) => q.pillar)).size).toBe(5);
      expect(five.some((q) => q.season === "өвөл")).toBe(false);
    }
  });

  it("keeps every hand-written quest short, safe and possible", () => {
    expect(QUEST_POOL.filter((q) => !q.season && /(^|[^\p{L}])(цас|мөс|өвл|чарга)/iu.test(q.title)).map((q) => q.title)).toEqual(["🧊 Мөсөн тэсвэр"]);
    const plain = (t: string) => t.replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
    expect(new Set(QUEST_POOL.map((q) => plain(q.title))).size).toBe(QUEST_POOL.length);
    expect(QUEST_POOL.filter((q) => q.title.length > 32 || q.description.length > 180 || q.minutes < 5 || q.minutes > 180)).toEqual([]);
    expect(QUEST_POOL.filter((q) => !/зур[аг]|бичлэг/i.test(q.description)).map((q) => q.title)).toEqual([]); // says what to show
    expect(QUEST_POOL.filter((q) => q.difficulty === "LEGENDARY" && q.minutes < 60)).toEqual([]);
    expect(QUEST_POOL.filter((q) => !q.team && /(^|\s)баг(аараа| нийл| бүрэн|ийн)/i.test(q.description) && q.difficulty !== "LEGENDARY").map((q) => q.title)).toEqual([]);
    for (const p of PILLARS) expect(QUEST_POOL.filter((q) => q.pillar === p).length).toBeGreaterThan(25);
  });

  it("gives a class things for a break, on school days only", async () => {
    for (const q of CLASS_QUESTS) {
      expect(q, q.title).toMatchObject({ outdoor: false, difficulty: expect.stringMatching(/^(EASY|MEDIUM)$/) });
      expect(q.minutes, q.title).toBeLessThanOrEqual(20);
      expect(q.description, q.title).toMatch(/зур[аг]|бичлэг/i);
      expect(q.title.length > 32 || q.description.length > 180 || !!q.team, q.title).toBe(false);
    }
    const plain = (t: string) => t.replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
    expect(new Set([...QUEST_POOL, ...CLASS_QUESTS].map((q) => plain(q.title))).size).toBe(QUEST_POOL.length + CLASS_QUESTS.length);
    for (const p of PILLARS) expect(CLASS_QUESTS.filter((q) => q.pillar === p).length).toBeGreaterThanOrEqual(4);

    vi.stubEnv("ANTHROPIC_API_KEY", "a key that must not be used");
    const ctx = { season: "өвөл", harsh: true } as never;
    const inSchool = new Set(CLASS_QUESTS.map((q) => q.title));
    const count = async (day: string) => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T04:00:00Z`) });
      const quests = await generateQuests(5, { members: 30, classroom: true, ctx });
      vi.useRealTimers();
      expect(quests).toHaveLength(5);
      expect(new Set(quests.map((q) => q.title)).size).toBe(5);
      expect(quests.every((q) => q.minutes <= 45)).toBe(true);
      return quests.filter((q) => inSchool.has(q.title)).length;
    };
    expect([await count("2027-01-20"), await count("2027-01-23"), await count("2027-01-05")]).toEqual([3, 0, 0]);
  });

  it("gives a family things that two ages can do at home, longer ones on free days", async () => {
    const plain = (t: string) => t.replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
    const titles = [...QUEST_POOL, ...CLASS_QUESTS, ...FAMILY_QUESTS].map((q) => plain(q.title));
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
    for (const q of FAMILY_QUESTS) {
      expect(q.description, q.title).toMatch(/зур[аг]|бичлэг/i);
      expect(q.description, q.title).not.toMatch(/(^|[^\p{L}])(чи|чиний|чинь|найз\p{L}*|анги\p{L}*)([^\p{L}]|$)/iu); // it speaks to a parent and a child at once
      expect(q.title.length > 32 || q.description.length > 180 || !!q.team || q.minutes < 5 || q.minutes > 180, q.title).toBe(false);
    }
    for (const p of PILLARS) expect(FAMILY_QUESTS.filter((q) => q.pillar === p && q.minutes <= 60).length, p).toBeGreaterThan(6);

    vi.stubEnv("ANTHROPIC_API_KEY", "a key that must not be used");
    const home = new Set(FAMILY_QUESTS.map((q) => q.title));
    const morning = async (day: string, more: object = {}, n = 5) => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T04:00:00Z`) });
      const quests = await generateQuests(n, { members: 2, family: true, ctx: { season: "өвөл", harsh: true } as never, ...more });
      vi.useRealTimers();
      expect(new Set(quests.map((q) => q.title)).size).toBe(n);
      return quests;
    };
    for (let i = 0; i < 20; i++) {
      const school = await morning("2027-01-20");
      expect(school.filter((q) => home.has(q.title))).toHaveLength(3);
      expect(school.every((q) => q.minutes <= 60 && q.difficulty !== "LEGENDARY")).toBe(true);
      expect((await morning("2027-01-23")).filter((q) => home.has(q.title))).toHaveLength(3);
      expect(await morning("2027-01-20", { hard: true }, 1)).toMatchObject([{ difficulty: "HARD" }]);
    }
  });

  it("reads today's daytime weather only", () => {
    const at = (time: string, t: number, symbol: string, wind = 2) => ({
      time,
      data: { instant: { details: { air_temperature: t, wind_speed: wind } }, next_1_hours: { summary: { symbol_code: symbol } } },
    });
    const day = readForecast(
      [
        at("2026-12-24T00:00:00Z", -29.6, "clearsky_day"), // 08:00, before the day starts
        at("2026-12-24T04:00:00Z", -18.4, "lightsnow"),
        at("2026-12-24T07:00:00Z", -15.2, "cloudy", 10),
        at("2026-12-25T04:00:00Z", 30, "rain"), // tomorrow
      ],
      new Date("2026-12-24T00:10:00Z"),
    );
    expect(day).toEqual({ min: -18, max: -15, now: -30, sky: "snow", windy: true });
    expect(readForecast([])).toBeNull();
    expect(isHarsh(day, 12)).toBe(true);
    expect(isHarsh({ min: 10, max: 20, now: 15, sky: "clear", windy: true }, 7)).toBe(false);
    expect(isHarsh(null, 1)).toBe(true); // no forecast in January
  });
});

describe("Plus and payments", () => {
  it("accepts known choices only", () => {
    for (const bad of ["toString", "__proto__", "", null, 1, {}]) {
      for (const check of [isProduct, isMood, isQuestTheme, isBossLook, isAccent]) expect(check(bad)).toBe(false);
    }
    expect(isProduct("PLUS_30") && isMood("LOW") && isQuestTheme("food") && isBossLook("exam") && isAccent("pink")).toBe(true);
  });

  it("gives one personal quest a day with Plus and one a week without", () => {
    const now = new Date("2026-12-24T10:00:00Z"); // Thursday evening
    expect(quotaWindow(true, now)).toEqual({ since: new Date("2026-12-23T16:00:00Z"), nextAt: new Date("2026-12-24T16:00:00Z") });
    expect(quotaWindow(false, now)).toEqual({ since: new Date("2026-12-20T16:00:00Z"), nextAt: new Date("2026-12-27T16:00:00Z") });
  });

  it("counts only paid rows, up to the full price", () => {
    const row = (payment_status: string, payment_amount: number | string) => ({ payment_status, payment_amount });
    expect(coversAmount({ rows: [row("PAID", "4900.00")] }, 4900)).toBe(true);
    expect(coversAmount({ rows: [row("PAID", 2000), row("PAID", 2900)] }, 4900)).toBe(true);
    expect(coversAmount({ rows: [row("NEW", 4900), row("PAID", 100)] }, 4900)).toBe(false);
    expect(coversAmount({ rows: [row("PAID", "x")] }, 4900)).toBe(false);
    expect(coversAmount(null, 4900)).toBe(false);
  });

  it("reads the token lifetime as a date or as a duration", () => {
    expect(tokenExpiry(1_800_000_000, 0)).toBe(1_800_000_000_000);
    expect(tokenExpiry(86_400, 1000)).toBe(86_401_000);
    expect(tokenExpiry(undefined, 1000)).toBe(301_000);
  });
});

describe("impact export", () => {
  const sub = (userId: string, at: string, over: object = {}) => ({
    userId,
    at: new Date(at),
    approveCount: 1,
    pillar: "KIND" as const,
    minutes: 30,
    team: "10Б" as string | null,
    season: null,
    ...over,
  });
  const pulse = (week: string, n: number, screen = 0) => ({ week, _avg: { connected: 3.26, outsideDays: 4, screenHours: 5.04 }, _count: { _all: n, screenHours: screen } });

  it("counts per week, and hides survey averages of small groups", () => {
    const rows = weeklyRows(
      [sub("a", "2026-12-21T01:00:00Z"), sub("a", "2026-12-22T01:00:00Z", { team: null }), sub("b", "2026-12-15T01:00:00Z")],
      [pulse("2026-12-21", MIN_GROUP, MIN_GROUP - 1), pulse("2026-12-14", MIN_GROUP - 1), pulse("2026-12-07", MIN_GROUP + 3, MIN_GROUP)],
    );
    expect(rows).toMatchObject([
      { week: "2026-12-07", approved_quests: 0, screen_answers: 5, avg_screen_hours_a_day: 5 },
      { week: "2026-12-14", approved_quests: 1, survey_answers: 4, avg_felt_connected_1_to_5: "", avg_days_outside: "" },
      { week: "2026-12-21", approved_quests: 2, active_people: 1, approved_by_a_friend: 1, estimated_hours: 1, kind: 2, avg_felt_connected_1_to_5: 3.3, screen_answers: 4, avg_screen_hours_a_day: "" },
    ]);
    const lines = toCsv(rows).trim().split("\n");
    expect(lines).toHaveLength(4);
    expect(new Set(lines.map((l) => l.split(",").length)).size).toBe(1);
  });
});

describe("deleting files", () => {
  it("touches only our own upload folder", () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "ours");
    const base = "https://res.cloudinary.com/ours";
    expect(mediaOf(`${base}/image/upload/v12/sidequest/a_b-1.jpg`)).toEqual({ type: "image", publicId: "sidequest/a_b-1" });
    expect(mediaOf(`${base}/video/upload/sidequest/x/y.mp4`)).toEqual({ type: "video", publicId: "sidequest/x/y" });
    for (const url of [`${base}/image/upload/v12/other/a.jpg`, "https://res.cloudinary.com/theirs/image/upload/sidequest/a.jpg", "not a url"]) {
      expect(mediaOf(url)).toBeNull();
    }
  });
});

describe("people who kept going", () => {
  const start = Date.parse("2026-06-06T04:00:00Z");
  const quest = (userId: string, day: number, season: number | null = 1) => ({ userId, at: new Date(start + day * 24 * 3600 * 1000), season });
  const after = (day: number) => new Date(start + day * 24 * 3600 * 1000);
  const sorted = (...quests: ReturnType<typeof quest>[]) => quests.sort((a, b) => a.at.getTime() - b.at.getTime());

  it("counts whoever did a quest again four weeks later, and only after eight weeks", () => {
    const first = ["a", "b", "c", "d", "e", "f"].map((id) => quest(id, 0));
    const done = sorted(...first, quest("a", 1), quest("a", 28), quest("b", 27), quest("c", 80), quest("d", 200, null));
    expect(whoStayed(done, 1, after(55))).toEqual([{ season: 1, people: 0, stayed: null, ready: "2026-08-01" }]);
    expect(whoStayed(done, 1, after(56))).toEqual([{ season: 1, people: 6, stayed: 3, ready: null }]);
  });

  it("puts everybody into the season of their very first quest, and says nothing about small groups", () => {
    const old = ["a", "b", "c", "d", "e"].map((id) => quest(id, 0));
    const fresh = ["v", "w", "x", "y"].map((id, i) => quest(id, 100 + i, null));
    const done = sorted(...old, quest("a", 130, null), ...fresh);
    expect(whoStayed(done, 2, after(400))).toEqual([
      { season: 1, people: 5, stayed: 1, ready: null },
      { season: 2, people: 4, stayed: null, ready: null },
    ]);
    // The fifth one makes the day of the first number known
    expect(whoStayed(sorted(...done, quest("z", 110, null)), 2, after(120))[1]).toEqual({ season: 2, people: 0, stayed: null, ready: "2026-11-19" });
    expect(whoStayed([], 1, after(0))).toEqual([{ season: 1, people: 0, stayed: null, ready: null }]);
  });
});

describe("weeks on the public impact chart", () => {
  const now = new Date("2026-12-24T04:00:00Z");
  it("starts at the first approved quest", () => {
    const weeks = weeksToShow(new Date("2026-06-03T04:00:00Z"), now);
    expect([weeks.length, weeks[0], weeks.at(-1)]).toEqual([30, "2026-06-01", "2026-12-21"]);
  });
  it("shows at least 12 weeks and at most a year", () => {
    expect(weeksToShow(null, now)).toHaveLength(12);
    const long = weeksToShow(new Date("2024-01-01T04:00:00Z"), now);
    expect([long.length, long.at(-1)]).toEqual([52, "2026-12-21"]);
  });
});
