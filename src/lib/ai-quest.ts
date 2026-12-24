import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { GoogleGenerativeAI, SchemaType, type Schema } from "@google/generative-ai";
import { z } from "zod";
import { PILLARS, PILLAR_INFO, type Pillar } from "@/lib/pillars";
import { describeDay, getDayContext, type DayContext } from "@/lib/quest-context";
import { MOODS, QUEST_THEMES, type Mood, type QuestTheme } from "@/lib/plans";
import { CLASS_QUESTS } from "@/lib/class-quests";
import { FAMILY_QUESTS } from "@/lib/family-quests";
import { pickFromPool, QUEST_POOL } from "@/lib/quest-pool";
import { isFreeDay } from "@/lib/school-days";

export type DifficultyType = "EASY" | "MEDIUM" | "HARD" | "LEGENDARY";
export type BonusClassType = "TANK" | "MAGE" | "CLOWN" | "NONE";

export interface AiQuest {
  title: string;
  description: string;
  rewardXP: number;
  rewardCoins: number;
  difficulty: DifficultyType;
  bonusClass: BonusClassType;
  pillar: Pillar;
  minutes: number;
}

export interface QuestBrief {
  /** People in the group. 1 means a personal quest. */
  members: number;
  /** Character classes in the group, without names. */
  classes?: string[];
  /** Titles from the last days, so the AI does not repeat itself. */
  recentTitles?: string[];
  interests?: string[];
  /** Theme the party picked for its daily quests. */
  theme?: QuestTheme;
  /** Personal quest only: how the person feels, and how long they have. */
  mood?: Mood;
  /** Hand-written quests only: nothing outside these directions */
  pillars?: Pillar[];
  maxMinutes?: number;
  /** Golden dice: only HARD and LEGENDARY quests, which pay the most. */
  hard?: boolean;
  /** A school class: no AI, nothing that needs the whole group, and on school days mostly things for a break */
  classroom?: boolean;
  /** A parent and a child: no AI, nothing that needs a group, and at most an hour on a school day */
  family?: boolean;
  /** Towns that the people of the group chose, see towns.ts. The AI hears about the weather only. */
  towns?: (string | null)[];
  ctx?: DayContext;
}

// Шагналын хязгаарлалтыг нэг газар тодорхойлж өгснөөр Скэма болон Кламп зөрөхгүй
const REWARD_CONFIG = {
  EASY: { xp: [30, 60], coin: [5, 15] },
  MEDIUM: { xp: [61, 100], coin: [16, 30] },
  HARD: { xp: [101, 180], coin: [31, 60] },
  LEGENDARY: { xp: [181, 300], coin: [61, 100] },
} as const;

const QuestOut = z.object({
  title: z.string().describe("Эхэндээ 1 emoji-той, 2-4 үгтэй, 30 тэмдэгтээс богино нэр"),
  description: z.string().describe("1-2 өгүүлбэр: яг юу хийх, юуг зураг авахыг хэлнэ. 180 тэмдэгтээс богино"),
  pillar: z.enum(PILLARS),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD", "LEGENDARY"]),
  minutes: z.number().int().describe("Бодит амьдрал дээр зарцуулах минут, 5-180"),
  outdoor: z.boolean().describe("Гадаа хийдэг бол true"),
  bonusClass: z.enum(["TANK", "MAGE", "CLOWN", "NONE"]),
});
const BatchOut = z.object({ quests: z.array(QuestOut) });
type RawQuest = z.infer<typeof QuestOut>;

const SYSTEM_PROMPT = `Чи бол SideQuest тоглоомын quest зохиогч. Тоглогчид нь Монголын ахлах ангийн сурагчид, 3-10 найзын баг.

Зорилго: утсаа тавиад найзуудтайгаа бодит амьдрал дээр сонирхолтой зүйл хийлгэх. Quest бүр нь маргааш ярихаар дурсамж болох ёстой.

Сайн quest:
- Өнөөдөр, мөнгө бараг зарахгүй, өөрт байгаа зүйлээр хийж болно.
- Нэг тодорхой үйлдэлтэй, бас нэг санаанд оромгүй нөхцөлтэй. "Ном унш" биш, "Уншиж үзээгүй номоо таамгаар нээж 10 хуудас унш".
- Нэг зураг эсвэл богино бичлэгээр баталж болно. Юуг зураг авахыг хэлсэн байна.
- Хөгжилтэй, богино, найздаа хэлж байгаа мэт "чи" гэж бичнэ. Үг бүр зөв, байгалийн монгол хэл байна. Ө, Ү үсгийг зөв хэрэглэ.

Таван чиглэл:
${PILLARS.map((p) => `- ${p}: ${PILLAR_INFO[p].hintMn}`).join("\n")}

bonusClass: TANK нь биеийн хүч, гадаа. MAGE нь мэдлэг, бодох. CLOWN нь инээдтэй, хүнтэй харилцах. Тохирохгүй бол NONE.

Хэзээ ч бүү зохио: архи, тамхи, мансууруулах бодис, зам дээрх эсвэл өндөр, мөсөн дээрх аюултай үйлдэл, галтай тоглох, хүйтэн, халуунд хэн удаан тэсэхийг шалгах, гадаа хувцсаа тайлах, амьсгаагаа түгжих, хоолоо хасах, биеэ шүүмжлэх, танихгүй хүнтэй ганцаараа уулзах, хүний зөвшөөрөлгүй зураг авах, хаяг, утасны дугаар ил гаргах, хэн нэгнийг доромжлох.

Жишээ өнгө аяс (бүү давт):
${PILLARS.flatMap((p) => QUEST_POOL.filter((q) => q.pillar === p).slice(2, 4)).map((q) => `- ${q.title}: ${q.description}`).join("\n")}`;

function buildRequest(count: number, brief: QuestBrief, ctx: DayContext): string {
  const personal = brief.members <= 1;
  const lines = [
    describeDay(ctx),
    personal ? "Нэг хүний хувийн quest." : `Баг: ${brief.members} хүн.`,
    brief.classes?.length ? `Багийн class: ${brief.classes.join(", ")}.` : null,
    brief.interests?.length ? `Сонирхол: ${brief.interests.slice(0, 8).join(", ")}.` : null,
    brief.mood ? MOODS[brief.mood].brief : null,
    brief.maxMinutes ? `Хамгийн ихдээ ${brief.maxMinutes} минут зав байна. minutes үүнээс хэтрэхгүй.` : null,
    brief.theme ? `Багийн сонгосон сэдэв: ${QUEST_THEMES[brief.theme].brief} Quest-ийн тал орчим нь энэ сэдэвтэй байна.` : null,
    brief.recentTitles?.length
      ? `Сүүлийн үеийн quest (эдэнтэй төстэй зүйл бүү гарга): ${brief.recentTitles.slice(0, 40).join("; ")}.`
      : null,
    "",
    `Яг ${count} quest зохио. Бүгд өөр чиглэлтэй байна${count > PILLARS.length ? " (чиглэл давтагдаж болно)" : ""}.`,
    brief.hard
      ? "Хүндрэл: зөвхөн HARD эсвэл LEGENDARY. Хийхэд хүч, цаг орох ч ярих түүхтэй үлдэнэ."
      : count >= 5 && !personal
      ? "Хүндрэл: 2 EASY, 1-2 MEDIUM, 1 HARD, 1 LEGENDARY. LEGENDARY нь баг хамтдаа хийх том үйл явдал байна."
      : personal
        ? "Ганцаараа эхлүүлж болох, бэлтгэл шаардахгүй байна. EASY эсвэл MEDIUM."
        : "Хүндрэл нь янз бүр байна.",
    personal
      ? "Өнөөдрийн цаг агаар, гарагт тохирсон байна."
      : "Дор хаяж нэг нь тухайн өдрийн цаг агаар, гараг эсвэл баяртай шууд холбоотой байна.",
  ];
  return lines.filter((l) => l !== null).join("\n");
}

// The cron has 60 seconds. One slow writer must leave time for the next one.
let _claude: Anthropic | null = null;

async function askClaude(prompt: string): Promise<RawQuest[]> {
  _claude ??= new Anthropic({ timeout: 22_000, maxRetries: 0 });
  const response = await _claude.messages.parse({
    model: "claude-haiku-5-5",
    max_tokens: 12_000,
    // Every lobby sends the same rules, so cache them.
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: prompt }],
    output_config: { effort: "medium", format: zodOutputFormat(BatchOut) },
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined the request");
  if (!response.parsed_output) throw new Error(`Claude returned no quests (${response.stop_reason})`);
  return response.parsed_output.quests;
}

const GEMINI_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    quests: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING, description: QuestOut.shape.title.description },
          description: { type: SchemaType.STRING, description: QuestOut.shape.description.description },
          pillar: { type: SchemaType.STRING, format: "enum", enum: [...PILLARS] },
          difficulty: { type: SchemaType.STRING, format: "enum", enum: Object.keys(REWARD_CONFIG) },
          minutes: { type: SchemaType.INTEGER, description: QuestOut.shape.minutes.description },
          outdoor: { type: SchemaType.BOOLEAN, description: QuestOut.shape.outdoor.description },
          bonusClass: { type: SchemaType.STRING, format: "enum", enum: ["TANK", "MAGE", "CLOWN", "NONE"] },
        },
        required: ["title", "description", "pillar", "difficulty", "minutes", "outdoor", "bonusClass"],
      },
    },
  },
  required: ["quests"],
};

/** Gemini answers 503 when it is busy, so the lighter model is asked next. */
const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-3.5-flash-lite"];

async function askGemini(prompt: string): Promise<RawQuest[]> {
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  let lastError: unknown;
  for (const name of GEMINI_MODELS) {
    try {
      const model = client.getGenerativeModel(
        {
          model: name,
          systemInstruction: SYSTEM_PROMPT,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: GEMINI_SCHEMA,
            temperature: 1.0, // Олон янзын квест үүсгэхийн тулд 1.0 байлгасан нь зөв
          },
        },
        { timeout: 16_000 },
      );
      const result = await model.generateContent(prompt);
      return BatchOut.parse(JSON.parse(result.response.text())).quests;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

const BANNED = /архи|тамхи|вейп|vape|мансууруул|хар тамхи|амьсгаагаа түгж|амьсгалаа түгж/i;
/** Contests of who stands the cold or the heat longest */
const ENDURE = /тэсвэр|тэсэ[хжэлв]|тэсч|удаан зогс|минут\S*\s+зогс|цант+а[лх]|даар(тал|ах хүртэл)|хөлд(тө|өх хүртэ)л|хувцсаа тайл|малгайгүй|бээлийгүй|нүцгэн|хөл нүц/i;

/** Every outdoor quest on a dangerous day ends with this, whoever wrote it. */
export function withCare<T extends { description: string; outdoor: boolean }>(q: T, ctx: Pick<DayContext, "harsh" | "season">): T {
  if (!ctx.harsh || !q.outdoor) return q;
  const care = ctx.season === "зун" ? "Ус, малгайгаа аваарай." : "Малгай, бээлийгээ өмсөөрэй.";
  return { ...q, description: `${q.description.trim()} ${care}` };
}
const clamp = (n: number, [lo, hi]: readonly [number, number]) => Math.round(Math.min(Math.max(n, lo), hi));

/** XP and coins follow the difficulty, and inside its range the time the quest takes. */
export function rewardFor(difficulty: DifficultyType, minutes: number): { xp: number; coins: number } {
  const { xp, coin } = REWARD_CONFIG[difficulty];
  const share = Math.min(Math.max(minutes, 5), 60) / 60;
  return {
    xp: clamp(xp[0] + (xp[1] - xp[0]) * share, xp),
    coins: clamp(coin[0] + (coin[1] - coin[0]) * share, coin),
  };
}

export function toQuest(raw: RawQuest): AiQuest {
  const minutes = clamp(raw.minutes, [5, 180]);
  const reward = rewardFor(raw.difficulty, minutes);
  return {
    title: raw.title.trim().slice(0, 60),
    description: raw.description.trim().slice(0, 400),
    pillar: raw.pillar,
    difficulty: raw.difficulty,
    bonusClass: raw.bonusClass,
    minutes,
    rewardXP: reward.xp,
    rewardCoins: reward.coins,
  };
}

/** Drop answers that are empty, unsafe, repeated, or keep people outside too long in bad weather. */
export function keepGood(raw: RawQuest[], ctx: Pick<DayContext, "harsh">, recent: string[] = []): RawQuest[] {
  const seen = new Set(recent.map((t) => t.trim().toLowerCase()));
  return raw.filter((q) => {
    const key = q.title.trim().toLowerCase();
    if (!key || q.description.trim().length < 15 || seen.has(key)) return false;
    if (BANNED.test(`${q.title} ${q.description}`)) return false;
    if (ctx.harsh && q.outdoor && (q.minutes > 15 || ENDURE.test(`${q.title} ${q.description}`))) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Quests that suit today. Claude Haiku 5.5 writes them when ANTHROPIC_API_KEY is set, otherwise Gemini.
 * Missing or bad answers are filled from the hand-written pool, so this always returns `count` quests.
 */
export async function generateQuests(count: number, brief: QuestBrief, { ai = true } = {}): Promise<AiQuest[]> {
  const ctx = brief.ctx ?? (await getDayContext(brief.towns));
  const recent = brief.recentTitles ?? [];
  const prompt = buildRequest(count, brief, ctx);

  const maxMinutes = brief.classroom ? 45 : brief.family && !isFreeDay() ? 60 : brief.maxMinutes;
  const day = { harsh: ctx.harsh, season: ctx.season, apart: ctx.apart, noBus: ctx.noBus, maxMinutes, hard: brief.hard };
  const own = brief.family ? FAMILY_QUESTS : brief.classroom && !isFreeDay() ? CLASS_QUESTS : null;
  let good: RawQuest[] = own ? pickFromPool(Math.ceil(count * 0.6), { ...day, from: own, avoid: recent }) : [];
  const writers = !ai || own || brief.classroom ? [] : [
    process.env.ANTHROPIC_API_KEY ? askClaude : null,
    process.env.GEMINI_API_KEY ? askGemini : null,
  ].filter((w) => w !== null);
  for (const ask of writers) {
    try {
      good = keepGood(await ask(prompt), ctx, recent)
        .filter((q) => !brief.maxMinutes || q.minutes <= brief.maxMinutes)
        .filter((q) => !brief.hard || q.difficulty === "HARD" || q.difficulty === "LEGENDARY")
        .slice(0, count);
      if (good.length > 0) break;
    } catch (err) {
      console.error("AI quest writer failed:", err instanceof Error ? err.message : err);
    }
  }

  if (good.length < count) {
    const used = new Set(good.map((q) => q.pillar));
    const open = PILLARS.filter((p) => !used.has(p));
    const missing = count - good.length;
    good = good.concat(
      pickFromPool(missing, {
        ...day,
        avoid: [...recent, ...good.map((q) => q.title)],
        pillars: brief.pillars ?? (brief.mood ? [...MOODS[brief.mood].pillars] : open.length >= missing ? open : undefined),
        solo: brief.members <= 1 || brief.classroom || brief.family,
      }),
    );
  }
  return good.map((q) => toQuest(withCare(q, ctx)));
}
