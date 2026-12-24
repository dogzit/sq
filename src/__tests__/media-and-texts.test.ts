import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { MEDALS } from "@/lib/medals";
import { fitWidth, thumb } from "@/lib/media-url";
import { CITY_STEPS } from "@/lib/city-rules";
import { PRIZES } from "@/lib/contest-rules";
import { EVENTS } from "@/lib/events";
import { INVITE_FRAME } from "@/lib/invite-rules";
import { effectPercent, FRAME_COLORS, SHOP_ITEMS, timeLeft } from "@/lib/shop-catalog";
import { TRIVIA_BANK } from "@/lib/trivia-bank";

const IMG = "https://res.cloudinary.com/demo/image/upload/v1/sidequest/submissions/a.jpg";
const VID = "https://res.cloudinary.com/demo/video/upload/v1/sidequest/submissions/a.mp4";

describe("smaller copies of photos", () => {
  it("asks Cloudinary for a square", () => {
    expect(thumb(IMG, 96, "face")).toBe(IMG.replace("/upload/", "/upload/c_fill,g_face,w_96,h_96,f_auto,q_auto/"));
  });
  it("turns a video into a picture of its first frame", () => {
    expect(thumb(VID, 240)).toBe("https://res.cloudinary.com/demo/video/upload/so_0,c_fill,w_240,h_240,q_auto/v1/sidequest/submissions/a.jpg");
    expect(fitWidth(VID)).toBe(VID);
  });
  it("leaves other addresses and already changed ones alone", () => {
    for (const url of ["https://lh3.googleusercontent.com/a/x", "/icon.png", "blob:abc", thumb(IMG, 96)]) {
      expect(thumb(url, 96)).toBe(url);
      expect(fitWidth(url)).toBe(url);
    }
  });
});

describe("what the seed puts in the database", () => {
  const mongolian = (t: string) => /[а-яөүё]/i.test(t);
  const unique = (list: string[]) => new Set(list).size === list.length;

  it("has a Mongolian text and a fair price for every shop item", () => {
    expect(unique(SHOP_ITEMS.map((i) => i.name))).toBe(true);
    expect(SHOP_ITEMS.filter((i) => !mongolian(i.name) || !mongolian(i.description))).toEqual([]);
    // Only what an event, a contest, the city or a friend gives has no price
    const given = [INVITE_FRAME, ...EVENTS.flatMap((e) => e.rewards.map((r) => r.value)), ...Object.values(PRIZES), ...CITY_STEPS.flatMap((s) => s.prize?.value ?? [])];
    expect(SHOP_ITEMS.filter((i) => i.price <= 0).map((i) => i.value).sort()).toEqual(given.sort());
  });

  it("draws every frame and moves the XP the way its shelf says", () => {
    for (const i of SHOP_ITEMS) {
      if (i.itemType === "AVATAR_FRAME") expect(FRAME_COLORS[i.value] ?? FRAME_COLORS[`${i.value}-l`], i.name).toBeTruthy();
      if (i.itemType === "XP_BOOST" || i.itemType === "BUFF") expect(Number(i.value), i.name).toBeGreaterThan(1);
      if (i.itemType === "DEBUFF") expect(Number(i.value), i.name).toBeLessThan(1);
    }
  });

  it("has a Mongolian text for every medal", () => {
    expect(unique(MEDALS.map((m) => m.key))).toBe(true);
    expect(MEDALS.filter((m) => !mongolian(m.name) || !mongolian(m.description))).toEqual([]);
  });

  it("gives every medal a rule that unlocks it", () => {
    const rules = readFileSync("src/lib/achievements.ts", "utf8");
    expect(MEDALS.filter((m) => !rules.includes(`"${m.key}"`)).map((m) => m.key)).toEqual([]);
  });

  it("asks clear questions with four different answers", () => {
    expect(unique(TRIVIA_BANK.map((q) => q.question))).toBe(true);
    expect(TRIVIA_BANK.filter((q) => q.options.length !== 4 || !unique([...q.options]))).toEqual([]);
    expect(TRIVIA_BANK.length).toBeGreaterThanOrEqual(200);
    // A Latin letter that looks like a Cyrillic one hides in a word
    expect(TRIVIA_BANK.flatMap((q) => [q.question, ...q.options]).filter((t) => /[a-z][а-яөүё]|[а-яөүё][a-z]/i.test(t))).toEqual([]);
  });

  it("writes the effect and the time left in short words", () => {
    expect([effectPercent("1.30"), effectPercent(0.75)]).toEqual(["+30%", "−25%"]);
    const now = Date.parse("2026-12-24T00:00:00Z");
    expect(timeLeft("2026-12-24T05:12:00Z", now)).toBe("5 цаг 12 мин");
    expect(timeLeft("2026-12-24T00:00:30Z", now)).toBe("1 мин");
    expect(timeLeft("2026-12-24T00:00:00Z", now)).toBeNull();
  });
});
