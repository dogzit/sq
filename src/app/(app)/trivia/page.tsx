"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { Brain, Check, Coins, Flame, ListChecks, Plus, X, Zap } from "lucide-react";
import QuestsNext from "@/components/QuestsNext";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import { fetchJson, useUser } from "@/lib/swr";
import { buzz } from "@/lib/haptics";
import { toast } from "sonner";

interface Question {
  id: string;
  question: string;
  options: string[];
  coinReward: number;
  xpReward: number;
  /** Null when SIDEQUEST wrote it */
  creator: { displayName: string; username: string; avatarUrl: string | null } | null;
}

interface Result {
  isCorrect: boolean;
  correctIndex: number;
  coinsEarned: number;
  xpEarned: number;
}

const TILE = ["bg-neon-pink text-[#22000E]", "bg-neon-blue text-[#00202A]", "bg-neon-gold text-[#241800]", "bg-neon-violet text-[#140A33]"];

/** One tap answers. The next question comes by itself, so a round feels like a game and not a form. */
export default function TriviaPage() {
  const { mutate: mutateUser } = useUser();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [left, setLeft] = useState(0);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [score, setScore] = useState({ right: 0, run: 0, xp: 0, coins: 0 });

  const load = useCallback(() => {
    fetchJson("/api/trivia")
      .then((d) => {
        setQuestions(d.questions || []);
        setLeft(d.left ?? 0);
        setIdx(0);
        setScore({ right: 0, run: 0, xp: 0, coins: 0 });
      })
      .catch(() => toast.error("Уншиж чадсангүй. Дахин оролдоно уу"))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const current = questions[idx];
  const done = !loading && questions.length > 0 && idx >= questions.length;

  useEffect(() => {
    if (done && score.right > 0) confetti({ particleCount: 90, spread: 80, origin: { y: 0.4 }, colors: ["#C8FF3D", "#FF3D8B", "#FFC83D"], disableForReducedMotion: true });
  }, [done, score.right]);

  async function answer(i: number) {
    if (picked !== null || !current) return;
    setPicked(i);
    buzz();
    try {
      const data: Result = await fetchJson(`/api/trivia/${current.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedIndex: i }),
      });
      setResult(data);
      buzz(data.isCorrect ? [15, 40, 25] : 60);
      setScore((s) => ({
        right: s.right + (data.isCorrect ? 1 : 0),
        run: data.isCorrect ? s.run + 1 : 0,
        xp: s.xp + data.xpEarned,
        coins: s.coins + data.coinsEarned,
      }));
      if (data.isCorrect) mutateUser();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Сүлжээний алдаа");
      setPicked(null);
    }
  }

  // On a computer the keys 1 to 4 answer too. The next question already has the focus, so Enter goes on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1;
      if (e.metaKey || e.ctrlKey || e.altKey || !(i >= 0 && i < (current?.options.length ?? 0))) return;
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return;
      answer(i);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function next() {
    setPicked(null);
    setResult(null);
    setIdx((i) => i + 1);
  }

  return (
    <>
      <TopBar
        showBack
        title="Асуулт"
        rightAction={
          <>
            <Link href="/trivia/mine" aria-label="Миний асуултууд" className="press flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">
              <ListChecks size={21} aria-hidden="true" />
            </Link>
            <Link href="/trivia/create" aria-label="Асуулт нэмэх" className="press flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">
              <Plus size={23} aria-hidden="true" />
            </Link>
          </>
        }
      />

      <div className="mx-auto max-w-md px-4 py-5 lg:max-w-none lg:px-8">
        {loading ? (
          <div className="skeleton-shimmer h-[26rem] rounded-3xl" />
        ) : questions.length === 0 ? (
          <div className="py-10 text-center">
            <Brain size={64} strokeWidth={1.5} className="mx-auto mb-5 text-neon-violet" aria-hidden="true" />
            <h2 className="font-display text-2xl font-extrabold">{left === 0 ? "Өнөөдрийнх дууслаа" : "Бүгдэд нь хариулчихлаа"}</h2>
            <p className="mx-auto mt-2 max-w-xs text-muted-foreground">
              {left === 0 ? "Маргааш шинэ асуултууд ирнэ. Тэр болтол найзуудаа гацаах асуулт бичээд үз." : "Шинэ асуулт алга. Найзуудаа гацаах асуулт өөрөө бичээд үз."}
            </p>
            <Link href="/trivia/create" className="btn-game mt-6">Асуулт бичих</Link>
            <QuestsNext className="mt-12" />
          </div>
        ) : done ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-14 text-center">
            <p className="font-display text-7xl font-black text-volt tnum">
              {score.right}<span className="text-muted-foreground">/{questions.length}</span>
            </p>
            <h2 className="mt-4 font-display text-2xl font-extrabold">
              {score.right === questions.length ? "Төгс!" : score.right * 2 >= questions.length ? "Гайгүй шүү" : "Дараагийнх чинь дээр"}
            </h2>
            <p className="mt-3 flex justify-center gap-5 text-lg font-bold tnum">
              <span className="inline-flex items-center gap-1.5 text-volt"><Zap size={20} fill="currentColor" aria-hidden="true" /> +{score.xp}</span>
              <span className="inline-flex items-center gap-1.5 text-neon-gold"><Coins size={20} aria-hidden="true" /> +{score.coins}</span>
            </p>
            <p className="mt-8 text-muted-foreground">Маргааш шинэ асуултууд ирнэ.</p>
            <Link href="/quests" className="btn-game mt-4">Quest хийх</Link>
            <QuestsNext className="mt-12" />
          </motion.div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div className="flex flex-1 gap-1" role="img" aria-label={`${questions.length} асуултын ${idx + 1}`}>
                {questions.map((q, i) => (
                  <span key={q.id} className={`h-2 flex-1 rounded-full transition-colors ${i < idx ? "bg-volt" : i === idx ? "bg-foreground" : "bg-secondary"}`} />
                ))}
              </div>
              {score.run > 1 && (
                <motion.span key={score.run} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="inline-flex items-center gap-1 font-display font-bold text-neon-orange tnum">
                  <Flame size={18} fill="currentColor" aria-hidden="true" /> {score.run}
                </motion.span>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, x: 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -60 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <h2 className="mt-8 min-h-[7.5rem] font-display text-[1.6rem] font-extrabold leading-tight [overflow-wrap:anywhere] lg:text-4xl lg:leading-tight">{current.question}</h2>
                <div className="mb-6 mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  {current.creator && <UserAvatar user={current.creator} size={24} linkToProfile={false} />} {current.creator?.displayName ?? "SIDEQUEST-ийн асуулт"}
                  <span className="ml-auto inline-flex items-center gap-1 font-bold text-volt tnum"><Zap size={15} fill="currentColor" aria-hidden="true" /> {current.xpReward}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-neon-gold tnum"><Coins size={15} aria-hidden="true" /> {current.coinReward}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 lg:gap-4">
                  {current.options.map((opt, i) => {
                    const right = result?.correctIndex === i;
                    const wrong = !!result && picked === i && !right;
                    return (
                      <motion.button
                        key={i}
                        onClick={() => answer(i)}
                        disabled={picked !== null}
                        animate={right ? { scale: [1, 1.05, 1] } : wrong ? { x: [0, -9, 9, -6, 6, 0] } : {}}
                        transition={{ duration: 0.4 }}
                        className={`press relative flex min-h-28 flex-col justify-between gap-2 rounded-2xl p-3.5 text-left text-lg font-bold leading-snug transition-opacity lg:min-h-36 lg:rounded-3xl lg:p-5 lg:pr-14 lg:text-xl ${TILE[i % 4]} ${result && !right && !wrong ? "opacity-30" : ""} ${picked !== null && !result && picked !== i ? "opacity-50" : ""}`}
                      >
                        <span className="[overflow-wrap:anywhere]">{opt}</span>
                        <kbd className="absolute right-4 top-4 hidden h-8 w-8 items-center justify-center rounded-lg bg-black/12 font-display text-base lg:flex" aria-hidden="true">{i + 1}</kbd>
                        {right && <Check size={28} strokeWidth={3.4} aria-label="Зөв" />}
                        {wrong && <X size={28} strokeWidth={3.4} aria-label="Буруу" />}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 h-14" role="status">
              {result && (
                <motion.button initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onClick={next} autoFocus className="btn-game w-full !py-4 text-base lg:w-auto lg:!px-10">
                  {idx + 1 >= questions.length ? "Дүнгээ харах" : result.isCorrect ? "Зөв! Дараагийнх" : "Дараагийнх"}
                </motion.button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
