import { describe, expect, it } from "vitest";
import { rewardFor } from "@/lib/ai-quest";
import { BOSS_REWARD } from "@/lib/boss";
import { dailyCheckInReward } from "@/lib/economy";
import { GUIDE } from "@/lib/guide";
import { marked, searchGuide } from "@/lib/guide-search";
import { talkOf } from "@/lib/help-talk";
import { BOSS_HP, CARDS, GIFTS, HITS, PET, readShagai, WEATHER } from "@/lib/help-toys";
import { HOLIDAYS } from "@/lib/holidays";
import { PET_STAGES } from "@/lib/pair-content";
import { PILLARS } from "@/lib/pillars";
import { QUEST_POOL } from "@/lib/quest-pool";

const questions = (query: string) => searchGuide(query).chapters.flatMap((c) => c.answers.map((x) => x.q));

describe("search of the help page", () => {
  it("finds the same answers for Cyrillic and for Latin letters, however somebody writes them", () => {
    for (const [cyrillic, ...latin] of [
      ["нууц үг", "nuuts ug", "nuuc üg"],
      ["газрын зураг", "gazriin zurag", "gazryn zurag"],
      ["хос", "hos", "khos"],
      ["шагнал", "shagnal"],
      ["эцэг эх", "etseg eh"],
      ["гэрчилгээ", "gerchilgee"],
      ["мөнгө", "mungu", "mongo"],
      ["устгах", "ustgah"],
      ["амьтан", "amitan"],
    ]) {
      const wanted = questions(cyrillic);
      expect(wanted.length, cyrillic).toBeGreaterThan(0);
      for (const word of latin) expect(questions(word), word).toEqual(expect.arrayContaining(wanted));
    }
  });

  it("understands a keyboard without «ө» and «ү», and English words", () => {
    expect(questions("хурээ")).toEqual(questions("хүрээ"));
    expect(questions("streak")).toContain("Streak гэж юу вэ?");
    expect(questions("QR")).toContain("Найзаа яаж урих вэ?");
    expect(questions("108")).toHaveLength(1);
  });

  it("puts what was asked before what only mentions it", () => {
    expect(questions("nuuts ug")[0]).toBe("Нууц үгээ мартчихлаа.");
    expect(questions("босс")[0]).toBe("Боссыг яаж ялдаг вэ?");
    expect(searchGuide("").chapters.map((c) => c.id)).toEqual(GUIDE.map((c) => c.id));
  });

  it("answers a whole question with what comes closest, and says so", () => {
    const found = searchGuide("миний зургийг яагаад татгалзчихсан юм бэ?");
    expect(found.near).toBe(true);
    expect(found.chapters[0].answers.map((x) => x.q)).toContain("Зураг маань татгалзсан. Одоо яах вэ?");
    expect(found.count).toBeLessThanOrEqual(6);
    expect(searchGuide("streak").near).toBe(false);
  });

  it("finds nothing for words that nobody wrote", () => {
    for (const query of ["сармагчингийн банана", "qwrtzp"]) expect(searchGuide(query), query).toMatchObject({ count: 0, chapters: [] });
  });

  it("gives everything without a word to look for", () => {
    const all = GUIDE.reduce((sum, c) => sum + c.answers.length, 0);
    for (const query of ["", "   ", "?"]) expect(searchGuide(query).count).toBe(all);
  });

  it("marks the found letters in the original text", () => {
    const hits = (text: string, look: string) => marked(text, look).filter((p) => p.hit).map((p) => p.text);
    expect(hits("Өөр quest-ээр солих", "uur")).toEqual(["Өөр"]);
    expect(hits("Газрын зураг", "gazriin")).toEqual(["Газрын"]);
    expect(hits("Цаг агаар, цагаан", "tsag")).toEqual(["Цаг", "цаг"]);
    expect(hits("Хүрээ, цол", "хурээ")).toEqual(["Хүрээ"]);
    expect(marked("Хүрээ, цол", "zurag")).toEqual([{ text: "Хүрээ, цол", hit: false }]);
    const text = "Шоо хаях, шагай шидэх, ямаа унах";
    for (const look of ["shagai", "yamaa", "шо", "a"]) expect(marked(text, look).map((p) => p.text).join("")).toBe(text);
  });
});

describe("the marmot of the help page", () => {
  it("says something else at every press, and it fits into his box", () => {
    const days = [null, ...HOLIDAYS.map((h) => h.id)];
    for (const holiday of days)
      for (const hour of [3, 8, 13, 23])
        for (const month of [1, 5, 7, 12]) {
          const talk = talkOf({ hour, month, holiday });
          expect(new Set(talk).size).toBe(talk.length);
          for (const words of talk) expect(words.length, words).toBeLessThanOrEqual(73);
        }
    expect(talkOf({ hour: 13, month: 12, holiday: "newyear" })[2]).toContain("Шинэ жилийн мэнд");
    expect(talkOf({ hour: 8, month: 7 }).join(" ")).toContain("Өглөөний мэнд");
  });
});

describe("toys of the help page", () => {
  const real = (title: string) => {
    const quest = QUEST_POOL.find((q) => q.title === title);
    expect(quest, title).toBeDefined();
    return quest!;
  };

  it("show quests that exist, with the XP they give", () => {
    for (const card of [...CARDS, ...HITS]) {
      const quest = real(card.title);
      expect(rewardFor(quest.difficulty, quest.minutes).xp, card.title).toBe(card.xp);
      if (card.pillar) expect(quest.pillar, card.title).toBe(card.pillar);
    }
    expect(CARDS.map((c) => c.pillar)).toEqual([...PILLARS]);
    for (const day of WEATHER) expect(real(day.title).outdoor, day.title).toBe(day.outdoor);
  });

  it("follow the rules of the game", () => {
    expect(GIFTS).toEqual(GIFTS.map((_, i) => dailyCheckInReward(i + 1)));
    expect(PET.map((p) => p.days)).toEqual(PET_STAGES);
    expect(BOSS_REWARD).toEqual({ xp: 60, coins: 60 });
    // Five quests are not enough, the sixth and smallest is
    const total = HITS.reduce((sum, h) => sum + h.xp, 0);
    expect(total).toBeGreaterThanOrEqual(BOSS_HP);
    expect(total - HITS.at(-1)!.xp).toBeLessThan(BOSS_HP);
  });

  it("read four thrown ankle bones", () => {
    expect(readShagai([2, 0, 3, 1])).toMatchObject({ name: "Дөрвөн бэрх!", best: true });
    expect(readShagai([0, 0, 0, 0])).toMatchObject({ name: "Дөрвөн морь", best: false });
    expect(readShagai([3, 2, 3, 3]).name).toBe("Гурван ямаа, хонь");
    expect(readShagai([1, 2, 2, 1]).name).toBe("Хоёр тэмээ, хоёр хонь");
    expect(readShagai([0, 3, 2, 3]).name).toBe("Хоёр ямаа, морь, хонь");
    expect(readShagai([0, 3, 2, 3]).words).toContain("Ямаа олон");
  });
});
