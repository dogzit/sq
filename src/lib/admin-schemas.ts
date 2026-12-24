import { z } from "zod";
import { MAX_WEEKS, MIN_CLASSES } from "@/lib/contest-rules";
import { PILLARS } from "@/lib/pillars";

const whole = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const POSTGRES_INT_MAX = 2_147_483_647;
const difficulty = z.enum(["EASY", "MEDIUM", "HARD", "LEGENDARY"]);

/** `level` is not editable: it always follows XP. */
export const adminUserUpdateSchema = z.object({
  id: z.string().min(1),
  xp: whole(0, 100_000_000).optional(),
  coins: whole(-POSTGRES_INT_MAX, POSTGRES_INT_MAX).optional(),
  streak: whole(0, 100_000).optional(),
});

/** The answer to a teacher. The admin may correct the spelling, so that one school is one school in the ranking. */
export const adminClassroomSchema = z.object({
  id: z.string().min(1),
  approve: z.boolean(),
  name: z.string().trim().min(1).max(50),
  school: z.string().trim().min(2).max(60),
  reason: z.string().trim().max(200).optional(),
});

/** A contest of classes. contest.ts checks the days and the classes themselves. */
export const adminContestSchema = z.object({
  title: z.string().trim().min(3).max(40),
  first: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weeks: whole(1, MAX_WEEKS).default(2),
  classIds: z.array(z.string().min(1)).min(MIN_CLASSES, "Хоёроос дээш анги сонгоно уу").max(100),
});

export const adminQuestStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "COMPLETED", "EXPIRED"]),
});

export const adminQuestCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1000),
  xpReward: whole(1, 10_000).default(50),
  coinReward: whole(0, 10_000).default(0),
  difficulty: difficulty.default("MEDIUM"),
  questType: z.enum(["DAILY", "EMERGENCY"]).default("DAILY"),
  lobbyId: z.string().min(1, "Lobby сонгоно уу"),
  bonusClass: z.enum(["TANK", "MAGE", "CLOWN", "NONE"]).nullish(),
  pillar: z.enum(PILLARS).nullish(),
  minutes: whole(5, 180).default(20),
  expiresInHours: z.coerce.number().positive().max(24 * 90).default(24),
});

export const adminShopItemSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().min(1).max(300),
    /** 0: the shop does not sell it, an event or a contest gives it */
    price: whole(0, 1_000_000),
    itemType: z.enum(["TITLE", "BUFF", "DEBUFF", "XP_BOOST", "QUEST_REROLL", "AVATAR_FRAME"]),
    value: z.string().trim().min(1).max(100),
    iconEmoji: z.string().trim().max(16).optional(),
    durationHours: whole(1, 168).default(24),
  })
  .refine(
    (i) => !["BUFF", "XP_BOOST"].includes(i.itemType) || (Number(i.value) > 1 && Number(i.value) <= 3),
    "Хүч өгөх зүйлийн утга 1-ээс их, 3-аас ихгүй байна (жишээ нь 1.25)",
  )
  .refine((i) => i.itemType !== "DEBUFF" || (Number(i.value) > 0 && Number(i.value) < 1), "Шоглоомын утга 0-ээс их, 1-ээс бага байна (жишээ нь 0.75)");
