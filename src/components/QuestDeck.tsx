"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from "framer-motion";
import { Check, Coins, Heart, Shuffle, Sparkles, Timer, Zap } from "lucide-react";
import PillarIcon from "@/components/PillarIcon";
import { Difficulty, splitLeadingEmoji } from "@/components/QuestCard";
import { buzz } from "@/lib/haptics";
import { PILLAR_INFO, pillarOf } from "@/lib/pillars";

const THROW = 90;

export function QuestFace({ quest, lang = "mn", small = false }: { quest: any; lang?: "mn" | "en"; small?: boolean }) {
  const pillar = pillarOf(quest);
  const { emoji, rest } = splitLeadingEmoji(quest.title);
  return (
    <div
      data-pillar={pillar}
      className={`pillar-solid relative flex h-full flex-col overflow-hidden rounded-[1.75rem] p-5 ${quest.difficulty === "LEGENDARY" ? "foil" : ""}`}
    >
      <PillarIcon pillar={pillar} size={210} strokeWidth={1.4} className="absolute -bottom-10 -right-10 opacity-[0.13]" />
      <div className="flex items-center justify-between text-[13px] font-bold">
        <span className="inline-flex items-center gap-1.5">
          <PillarIcon pillar={pillar} size={17} /> {quest.pillar ? PILLAR_INFO[pillar][lang] : "Чөлөөт"}
        </span>
        <Difficulty level={quest.difficulty} size={15} />
      </div>
      <div className={`mt-4 leading-none ${small ? "text-[2.6rem]" : "text-[3.4rem]"}`}>{emoji ?? <PillarIcon pillar={pillar} size={small ? 40 : 52} />}</div>
      <h3 className={`font-display font-extrabold leading-[1.15] [text-wrap:balance] ${small ? "mt-3 text-[1.15rem]" : "mt-4 text-[1.3rem]"}`}>{rest || quest.title}</h3>
      <p className={`font-medium leading-snug ${small ? "mt-1.5 line-clamp-3 text-sm" : "mt-2 line-clamp-4 text-[15px]"}`}>{quest.description}</p>
      <div className={`mt-auto flex items-center whitespace-nowrap pt-3 font-display text-[13px] font-bold tnum ${small ? "gap-3" : "gap-4"}`}>
        {quest.pairId && (
          <span className="inline-flex items-center gap-1">
            <Heart size={16} fill="currentColor" aria-hidden="true" /> Болзоо
          </span>
        )}
        {quest.forUserId ? (
          <span className="inline-flex items-center gap-1">
            <Sparkles size={16} aria-hidden="true" /> Зөвхөн чамд
          </span>
        ) : (
          <>
            <span className="inline-flex items-center gap-1">
              <Zap size={16} fill="currentColor" aria-hidden="true" /> {quest.xpReward} XP
            </span>
            {/* A narrow card has room for two of the three */}
            <span className={`inline-flex items-center gap-1 ${small ? "@max-[13.5rem]:hidden" : ""}`}>
              <Coins size={16} aria-hidden="true" /> {quest.coinReward}
            </span>
          </>
        )}
        <span className="inline-flex items-center gap-1">
          <Timer size={16} aria-hidden="true" /> {quest.minutes ?? 20} {lang === "en" ? "min" : "мин"}
        </span>
      </div>
    </div>
  );
}

/** A card to throw: right to take it, left to pass. The words appear on the card while it moves. */
export function SwipeCard({ yes, no, onThrow, onPick, picked = false, children }: {
  yes: string;
  no: string;
  onThrow: () => void;
  onPick: () => void;
  /** Leaves to the right, for decks where taking a card also brings the next one */
  picked?: boolean;
  children: React.ReactNode;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const take = useTransform(x, [20, THROW], [0, 1]);
  const skip = useTransform(x, [-THROW, -20], [1, 0]);

  function end(_: unknown, info: PanInfo) {
    const pull = info.offset.x + info.velocity.x * 0.12;
    if (pull > THROW) {
      buzz(18);
      onPick();
    } else if (pull < -THROW) {
      buzz(8);
      onThrow();
    }
  }

  return (
    <motion.div
      className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
      style={{ x, rotate }}
      drag="x"
      dragSnapToOrigin
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={end}
      initial={{ scale: 0.94, y: 14 }}
      animate={{ scale: 1, y: 0 }}
      variants={{ out: (right: boolean) => ({ x: right ? 420 : -420, rotate: right ? 22 : -22, opacity: 0, transition: { duration: 0.24, ease: "easeIn" } }) }}
      custom={picked}
      exit="out"
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
    >
      {children}
      <motion.span style={{ opacity: take }} className="absolute left-5 top-14 -rotate-12 rounded-xl border-4 border-[#14170A] px-3 py-1 font-display text-xl font-black text-[#14170A]">
        {yes}
      </motion.span>
      <motion.span style={{ opacity: skip }} className="absolute right-5 top-14 rotate-12 rounded-xl border-4 border-[#14170A] px-3 py-1 font-display text-xl font-black text-[#14170A]">
        {no}
      </motion.span>
    </motion.div>
  );
}

/** Today's quests as a hand of cards. Swipe right to take one, left for another. The buttons do the same. */
export default function QuestDeck({ quests }: { quests: any[] }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  const top = quests[at % quests.length];
  const behind = quests.length > 1 ? quests[(at + 1) % quests.length] : null;
  const third = quests.length > 2 ? quests[(at + 2) % quests.length] : null;

  return (
    <div>
      <div className="relative h-[19rem]">
        {third && (
          <div aria-hidden="true" className="absolute inset-0 origin-bottom translate-y-[1.35rem] scale-[0.88] opacity-45">
            <QuestFace quest={third} />
          </div>
        )}
        {behind && (
          <div aria-hidden="true" className="absolute inset-0 origin-bottom translate-y-[0.7rem] scale-[0.94] opacity-75">
            <QuestFace quest={behind} />
          </div>
        )}
        {reduced ? (
          <div className="absolute inset-0">
            <QuestFace quest={top} />
          </div>
        ) : (
          <AnimatePresence initial={false}>
            <SwipeCard key={`${top.id}-${at}`} yes="АВЛАА" no="ӨӨР" onThrow={() => setAt((n) => n + 1)} onPick={() => router.push(`/quests/${top.id}`)}>
              <QuestFace quest={top} />
            </SwipeCard>
          </AnimatePresence>
        )}
      </div>
      <div className={`flex gap-3 ${behind ? "mt-10" : "mt-4"}`}>
        {quests.length > 1 && (
          <button onClick={() => setAt((n) => n + 1)} className="btn-game-outline inline-flex flex-1 items-center justify-center gap-2">
            <Shuffle size={18} aria-hidden="true" /> Өөр
          </button>
        )}
        <Link href={`/quests/${top.id}`} className="btn-game inline-flex flex-[1.6] items-center justify-center gap-2">
          <Check size={19} strokeWidth={3} aria-hidden="true" /> Үүнийг хийе
        </Link>
      </div>
      <p className="sr-only" aria-live="polite">
        {splitLeadingEmoji(top.title).rest}
      </p>
    </div>
  );
}

/** The same cards side by side, for a screen that has room for them. What comes last takes the room that is left in its row. */
export function QuestHand({ quests, children }: { quests: any[]; children?: React.ReactNode }) {
  return (
    <div className="@container">
      <ul className="grid grid-cols-2 gap-4 @2xl:grid-cols-3">
        {quests.map((q, i) => (
          <motion.li key={q.id} className={`@container ${children ? "" : "@max-2xl:last:odd:col-span-2"}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: Math.min(i, 8) * 0.05, ease: [0.16, 1, 0.3, 1] }}>
            <Link href={q.href ?? `/quests/${q.id}`} className="block h-[17rem] rounded-[1.75rem] transition-transform duration-200 ease-out hover:-translate-y-1.5 hover:-rotate-1 active:scale-[0.98]">
              <QuestFace quest={q} small />
            </Link>
          </motion.li>
        ))}
        {children && (
          <li className="@max-2xl:[&:nth-child(odd)]:col-span-2 @2xl:[&:nth-child(3n+1)]:col-span-3 @2xl:[&:nth-child(3n+2)]:col-span-2">{children}</li>
        )}
      </ul>
    </div>
  );
}
