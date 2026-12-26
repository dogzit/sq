"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BatteryLow, CloudRain, Coffee, Flame, Sparkles, UsersRound, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import CityScene from "@/components/boss/CityScene";
import { QuestFace } from "@/components/QuestDeck";
import { SkeletonList } from "@/components/Skeleton";
import { buzz } from "@/lib/haptics";
import { FREE_MINUTES, MOODS, type Mood } from "@/lib/plans";
import { ApiError, fetchJson, usePlus } from "@/lib/swr";

const MOOD_ICON: Record<Mood, LucideIcon> = { BORED: Coffee, TIRED: BatteryLow, WIRED: Flame, LOW: CloudRain, SOCIAL: UsersRound };
const THINKING = ["Гадаа ямар байгааг харж байна", "Чиний дуртай зүйлсийг санаж байна", "Урьд хийсэн зүйлийг чинь алгасаж байна", "Одоо бараг боллоо"];
const DAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

/** One question, one card: a quest written for this person at this moment. */
export default function ForMePage() {
  const reduced = useReducedMotion();
  const { info, isError, mutate } = usePlus();
  const [minutes, setMinutes] = useState<number>(20);
  const [mood, setMood] = useState<Mood | null>(null);
  const [writing, setWriting] = useState(false);
  const [step, setStep] = useState(0);

  const quest = info?.personal.quest ?? null;

  useEffect(() => {
    if (!writing) return;
    setStep(0);
    const t = setInterval(() => setStep((n) => Math.min(n + 1, THINKING.length - 1)), 2200);
    return () => clearInterval(t);
  }, [writing]);

  async function ask() {
    if (!mood) return;
    setWriting(true);
    buzz(12);
    try {
      const d = await fetchJson("/api/quests/personal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ minutes, mood }) });
      buzz([14, 50, 26]);
      await mutate((old) => old && { ...old, personal: { ...old.personal, left: false, quest: d.quest } }, { revalidate: false });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");
      mutate();
    } finally {
      setWriting(false);
    }
  }

  const showCard = writing || !!quest;
  const next = info ? new Date(info.personal.nextAt) : null;

  return (
    <div className="relative">
      <TopBar overlay showBack title="Зөвхөн чамд" />
      <CityScene moon={false} className="flex min-h-[calc(100dvh-4rem)] flex-col px-4 pb-32 pt-20 lg:mx-8 lg:min-h-[calc(100dvh-6.5rem)] lg:rounded-[2rem] lg:px-10 lg:pb-28 lg:pt-12">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:max-w-lg">
          {!info ? (
            isError ? <p className="mt-10 text-center">Уншиж чадсангүй. Дахин оролдоно уу.</p> : <SkeletonList count={3} />
          ) : showCard ? (
            <div className="flex flex-1 flex-col justify-center">
              <div className="relative mx-auto h-[25rem] w-full max-w-[19rem] [perspective:1200px]">
                <motion.div
                  className="absolute inset-0 [transform-style:preserve-3d]"
                  initial={false}
                  animate={reduced ? { rotateY: quest ? 180 : 0 } : quest ? { rotateY: 180, y: 0, scale: 1 } : { rotateY: 0, y: [0, -10, 0], scale: 1 }}
                  transition={reduced ? { duration: 0 } : quest ? { type: "spring", stiffness: 120, damping: 15 } : { y: { repeat: Infinity, duration: 1.6, ease: "easeInOut" } }}
                >
                  <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] border-[6px] border-volt bg-[#0B0A12] [backface-visibility:hidden]">
                    <Sparkles size={84} strokeWidth={1.4} className="text-[var(--volt)]" aria-hidden="true" />
                  </div>
                  <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                    {quest && <QuestFace quest={quest} />}
                  </div>
                </motion.div>
              </div>
              <div className="mt-7 min-h-24 text-center" aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  {writing ? (
                    <motion.p key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="text-lg font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">
                      {THINKING[step]}
                    </motion.p>
                  ) : (
                    <motion.div key="go" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.45 }}>
                      <Link href={`/quests/${quest.id}`} className="btn-game w-full max-w-[19rem] !py-4 text-center">Хийе</Link>
                      <p className="mx-auto mt-4 max-w-[34ch] rounded-xl bg-[#0B0A12] px-4 py-2.5 text-sm">
                        {mood === "LOW" ? "Хэцүү байвал ганцаараа бүү үлд. Хүүхдийн утас 108 өдөр шөнөгүй, үнэгүй." : "24 цагийн дотор хий. XP байхгүй, зөвхөн чиний мөч."}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ) : !info.personal.left ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <h1 className="font-display text-3xl font-black leading-tight [text-shadow:0_2px_12px_rgba(0,0,0,.6)]">Хувийн quest-ээ авчихсан</h1>
              <p className="mt-3 max-w-[30ch] text-lg [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">
                Дараагийнх {info.plus.active ? "маргааш" : `${DAYS[new Date(next!.getTime() + 8 * 3600_000).getUTCDay()]} гарагт`} ирнэ.
              </p>
              <Link href="/quests" className="btn-game mt-7">Багийн quest үзэх</Link>
              {!info.plus.active && <Link href="/plus" className="mt-4 flex min-h-11 items-center font-semibold underline underline-offset-4">Өдөр бүр авмаар байна</Link>}
            </div>
          ) : (
            <>
              <h1 className="font-display text-[2rem] font-black leading-[1.08] [text-shadow:0_2px_12px_rgba(0,0,0,.6)]">Яг одоо чамд юу хэрэгтэй вэ?</h1>
              <fieldset className="mt-7">
                <legend className="mb-3 font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">Ямар байна?</legend>
                <div className="grid grid-cols-2 gap-2.5">
                  {(Object.keys(MOODS) as Mood[]).map((m, i) => {
                    const Icon = MOOD_ICON[m];
                    const on = mood === m;
                    return (
                      <button key={m} onClick={() => { setMood(m); buzz(8); }} aria-pressed={on} className={`press flex min-h-16 items-center gap-3 rounded-2xl px-4 text-left font-bold ${i === 4 ? "col-span-2" : ""} ${on ? "bg-volt text-ink" : "bg-[#171523] text-white"}`}>
                        <Icon size={23} className="flex-shrink-0" aria-hidden="true" /> {MOODS[m].name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <fieldset className="mt-7">
                <legend className="mb-3 font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">Хэдэн минут байна?</legend>
                <div className="grid grid-cols-4 gap-2.5">
                  {FREE_MINUTES.map((m) => (
                    <button key={m} onClick={() => { setMinutes(m); buzz(8); }} aria-pressed={minutes === m} className={`press min-h-14 rounded-2xl font-display text-xl font-black tnum ${minutes === m ? "bg-volt text-ink" : "bg-[#171523] text-white"}`}>
                      {m}
                    </button>
                  ))}
                </div>
              </fieldset>
              <button onClick={ask} disabled={!mood} className="btn-game mt-9 w-full !py-4 text-base">Надад нэгийг зохио</button>
            </>
          )}
        </div>
      </CityScene>
    </div>
  );
}
