import { GUIDE, type Answer, type Chapter } from "@/lib/guide";

// The search of the help page. Many people type Mongolian with Latin letters, each in their own way: «uur», «oor» and «öör» are all «өөр».
// So a word in Latin letters is compared by its sound, and a word in Cyrillic letter by letter.

const SOUND: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "iu", ж: "j", з: "z", и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "u", ө: "u",
  п: "p", р: "r", с: "s", т: "t", у: "u", ү: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "i", э: "e", ю: "iu", я: "ia",
  o: "u", ö: "u", ü: "u", y: "i", w: "v", x: "h", c: "ts",
};
/** Two Latin letters that are one sound */
const PAIRS: Record<string, string> = { kh: "h", zh: "j", ch: "ch", sh: "sh", ts: "ts" };

/** A text to compare, and for each of its letters the place that it had in the original */
interface Folded {
  text: string;
  at: number[];
}

/** «Өөр» and «uur» both become "uur", «газрын» and «gazryn» both "gazrin". */
function bySound(from: string): Folded {
  const low = from.toLowerCase();
  const at: number[] = [];
  let text = "";
  for (let i = 0; i < low.length; i++) {
    const pair = PAIRS[low.slice(i, i + 2)];
    for (const s of pair ?? SOUND[low[i]] ?? low[i]) {
      // How long an «и» is, everybody writes differently
      if (s === "i" && text.endsWith("i")) continue;
      text += s;
      at.push(i);
    }
    if (pair) i++;
  }
  return { text, at };
}

/** A keyboard without «ө» and «ү» gives «о» and «у» */
const byLetter = (from: string): string => from.toLowerCase().replaceAll("ө", "о").replaceAll("ү", "у");

const isLatin = (word: string) => !/[а-яёөү]/i.test(word);
const wordsOf = (query: string) => query.trim().split(/[\s?!.,:;«»"]+/).filter((w) => /[\p{L}\p{N}]/u.test(w));

/** Every text in both ways. It is made at the first search and never changes. */
interface Entry {
  x: Answer;
  /** What the question is about, and what the answer says */
  head: { sound: string; letter: string };
  all: { sound: string; letter: string };
}
let entries: Entry[] | null = null;
/** Only words, each with a space before it: «олох» must not find «болох» */
const both = (text: string) => {
  const words = ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ")}`;
  return { sound: bySound(words).text, letter: byLetter(words) };
};
const has = (text: Entry["all"], word: string) => (isLatin(word) ? text.sound.includes(` ${bySound(word).text}`) : text.letter.includes(` ${byLetter(word)}`));

/** Words that stand in every question and say nothing about it. «Yaj» is «яаж» too. */
const SMALL_WORDS = ["юу", "вэ", "бэ", "уу", "үү", "юм", "яаж", "яагаад", "яах", "би", "чи", "ямар", "гэж", "байна", "болох", "чадахгүй", "хэн", "хаана", "энэ", "нэг", "миний", "надад"];
const short = (word: string) => bySound(word).text.replace(/([aeu])\1/g, "$1");
const SMALL = new Set(SMALL_WORDS.map(short));
/** How a word begins: «тасарсан» and «тасарчихлаа» are one */
const stem = (word: string) => (word.length <= 5 ? word : word.slice(0, word.length <= 8 ? 5 : 6));

export interface Found {
  chapters: Chapter[];
  count: number;
  /** Nothing has every word. These come closest. */
  near: boolean;
  /** What to mark in the text */
  look: string;
}

export function searchGuide(query: string): Found {
  const words = wordsOf(query);
  /** In the order of the page, but what asks for exactly this (`first`) comes before what only mentions it */
  const pick = (keep: Set<Answer>, near: boolean, look: string, first = keep): Found => {
    const order = (x: Answer) => (first.has(x) ? 0 : 1);
    return {
      chapters: GUIDE.map((c) => ({ ...c, answers: c.answers.filter((x) => keep.has(x)).sort((a, b) => order(a) - order(b)) }))
        .filter((c) => c.answers.length > 0)
        .sort((a, b) => order(a.answers[0]) - order(b.answers[0])),
      count: keep.size,
      near,
      look,
    };
  };
  entries ??= GUIDE.flatMap((c) => c.answers.map((x) => ({ x, head: both(`${c.title} ${x.q} ${x.words ?? ""}`), all: both(`${c.title} ${x.q} ${x.a.join(" ")} ${x.words ?? ""}`) })));

  const exact = entries.filter((e) => words.every((w) => has(e.all, w)));
  if (exact.length) return pick(new Set(exact.map((e) => e.x)), false, words.join(" "), new Set(exact.filter((e) => words.every((w) => has(e.head, w))).map((e) => e.x)));

  // A whole sentence, or a word with another ending: compare how the words begin
  const stems = words.filter((w) => w.length > 2 && !SMALL.has(short(w))).map(stem);
  const scored = entries
    .map((e) => ({ x: e.x, score: stems.reduce((sum, w) => sum + (has(e.head, w) ? 2 : has(e.all, w) ? 1 : 0), 0) }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0].score;
  // One of many words, somewhere in the text, is no hit
  if (best < Math.max(2, stems.length)) return pick(new Set(), false, "");
  return pick(new Set(scored.filter((s) => s.score >= best * 0.75).slice(0, 6).map((s) => s.x)), true, stems.join(" "));
}

/** The text in pieces, with the found words marked */
export function marked(text: string, look: string): { text: string; hit: boolean }[] {
  const hits = new Uint8Array(text.length);
  for (const word of wordsOf(look)) {
    const sound = isLatin(word) ? bySound(text) : null;
    const [all, part] = sound ? [sound.text, bySound(word).text] : [byLetter(text), byLetter(word)];
    // One letter would paint half of the page
    if (part.length < 2) continue;
    for (let i = all.indexOf(part); i >= 0; i = all.indexOf(part, i + part.length)) {
      const end = i + part.length - 1;
      const from = sound ? sound.at[i] : i;
      if (!/[\p{L}\p{N}]/u.test(text[from - 1] ?? "")) hits.fill(1, from, (sound ? sound.at[end] : end) + 1);
    }
  }
  const pieces: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = pieces.at(-1);
    if (last && last.hit === !!hits[i]) last.text += text[i];
    else pieces.push({ text: text[i], hit: !!hits[i] });
  }
  return pieces;
}
