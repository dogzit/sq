import { afterEach, describe, expect, it, vi } from "vitest";
import { generateQuests } from "@/lib/ai-quest";
import { deckFor } from "@/lib/pair-content";
import { describeDay, getDayContext } from "@/lib/quest-context";
import { QUEST_POOL, pickFromPool } from "@/lib/quest-pool";
import { CAPITAL, TOWNS, isTown, townLabel, townOf, townsOf } from "@/lib/towns";

const plain = (title: string) => title.replace(/[^\p{L}\p{N} ]/gu, "").trim();

describe("the towns", () => {
  it("are the capital and the 21 aimags in alphabetical order, all inside Mongolia", () => {
    expect(TOWNS).toHaveLength(22);
    expect(TOWNS[0]).toBe(CAPITAL);
    expect(new Set(TOWNS.map((t) => t.id)).size).toBe(22);
    const aimags = TOWNS.slice(1).map((t) => t.aimag!);
    expect(new Set(aimags).size).toBe(21);
    expect(aimags).toEqual([...aimags].sort(new Intl.Collator("mn").compare));
    for (const { at: [lat, lon], id } of TOWNS) {
      expect(lat > 41.5 && lat < 52.2 && lon > 87.7 && lon < 120, id).toBe(true);
      // The forecast service asks for few decimals, and nobody needs more
      expect([Math.round(lat * 100) / 100, Math.round(lon * 100) / 100]).toEqual([lat, lon]);
    }
    expect([townLabel(CAPITAL), townLabel(townOf("murun")), townLabel(townOf("khovd"))]).toEqual(["Улаанбаатар", "Хөвсгөл (Мөрөн)", "Ховд аймаг"]);
  });

  it("take only what is on the list, and the capital for everybody else", () => {
    expect([isTown("darkhan"), isTown("Darkhan"), isTown("toString"), isTown(null), isTown(5)]).toEqual([true, false, false, false, false]);
    expect([townOf(null), townOf("atlantis"), townOf()]).toEqual([CAPITAL, CAPITAL, CAPITAL]);
    expect(townsOf([])).toEqual([CAPITAL]);
    expect(townsOf([null, null])).toEqual([CAPITAL]);
    // One of three has chosen: they play together, so they live together
    expect(townsOf([null, "erdenet", null]).map((t) => t.id)).toEqual(["erdenet"]);
    expect(townsOf(["ulaanbaatar", "khovd", "khovd", "gone"]).map((t) => t.id)).toEqual(["khovd", "ulaanbaatar"]);
  });
});

describe("a day in several towns", () => {
  afterEach(() => void (vi.unstubAllGlobals(), vi.useRealTimers()));
  // Every test starts a day later, so that no forecast of the last one is still kept
  let day = 14;
  const sky = (degrees: Record<string, number | null>) => {
    vi.useFakeTimers({ now: new Date(`2026-10-${++day}T02:00:00Z`) });
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      const town = TOWNS.find((t) => url.includes(`lat=${t.at[0]}&lon=${t.at[1]}`))!;
      asked.push(town.id);
      const air_temperature = degrees[town.id];
      if (air_temperature === null) return new Response("", { status: 503 });
      const time = new Date(Date.now() + 3_600_000).toISOString();
      return Response.json({ properties: { timeseries: [{ time, data: { instant: { details: { air_temperature, wind_speed: 2 } }, next_1_hours: { summary: { symbol_code: "clearsky_day" } } } }] } });
    });
    return asked;
  };

  it("speaks about the town of most people and takes care of the coldest", async () => {
    const asked = sky({ ulaanbaatar: -4, uliastai: -24 });
    const team = await getDayContext(["ulaanbaatar", "uliastai", "ulaanbaatar", null]);
    expect(team).toMatchObject({ weather: { now: -4 }, harsh: true, away: false, apart: true, noBus: true });
    expect(describeDay(team)).toContain("Улаанбаатарын цаг агаар: -4°");
    expect(describeDay(team)).toContain("өөр өөр хотод");

    const alone = await getDayContext(["uliastai"]);
    expect(alone).toMatchObject({ weather: { now: -24 }, harsh: true, away: true, apart: false });
    // The AI hears that it is not the capital, not which town it is
    expect(describeDay(alone)).toContain("Аймгийн төвийн цаг агаар: -24°");
    expect(describeDay(alone)).not.toMatch(/Улиастай|Завхан/);
    expect(await getDayContext()).toMatchObject({ weather: { now: -4 }, harsh: false, away: false, apart: false, noBus: false });
    // Many teams of the morning, two questions
    expect(asked).toEqual(["ulaanbaatar", "uliastai"]);
  });

  it("asks again later, and stays careful in winter without an answer", async () => {
    const asked = sky({ khovd: null });
    expect((await getDayContext(["khovd"])).weather).toBeNull();
    await getDayContext(["khovd"]);
    expect(asked).toHaveLength(1);
    vi.setSystemTime(Date.now() + 6 * 60_000);
    await getDayContext(["khovd"]);
    expect(asked).toHaveLength(2);
    vi.setSystemTime(new Date("2027-01-05T02:00:00Z"));
    expect((await getDayContext(["khovd"])).harsh).toBe(true);
  });

  it("gives nobody a bus that does not run or a meeting that cannot be", async () => {
    sky({ khovd: 3, ulaanbaatar: 5 });
    const bus = new Set(QUEST_POOL.filter((q) => q.bus).map((q) => plain(q.title)));
    const team = new Set(QUEST_POOL.filter((q) => q.team).map((q) => plain(q.title)));
    expect(bus.size).toBe(3);
    const all = (opts: object) => pickFromPool(QUEST_POOL.length, opts).map((q) => plain(q.title));
    expect(all({}).filter((t) => bus.has(t) || team.has(t))).toHaveLength(bus.size + team.size);
    expect(all({ noBus: true, apart: true }).some((t) => bus.has(t) || team.has(t))).toBe(false);
    for (let i = 0; i < 20; i++) {
      const quests = await generateQuests(5, { members: 4, towns: ["khovd", "ulaanbaatar"] }, { ai: false });
      expect(quests).toHaveLength(5);
      expect(quests.some((q) => bus.has(plain(q.title)) || team.has(plain(q.title)))).toBe(false);
    }
  });

  it("offers a pair no stairs of Zaisan when one of them lives elsewhere", () => {
    const ids = (capital: boolean) => deckFor("p1", [], { month: 7, harsh: false, capital }).map((i) => i.id);
    const only = ["bridge-wish", "pigeons", "zaisan-steps"];
    expect(ids(true)).toEqual(expect.arrayContaining(only));
    expect(ids(false)).toEqual(ids(true).filter((id) => !only.includes(id)));
  });
});
