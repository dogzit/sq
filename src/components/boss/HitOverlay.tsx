"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import confetti from "canvas-confetti";
import { Coins, Zap } from "lucide-react";
import Boss, { type BossMood } from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import HpBar from "@/components/boss/HpBar";
import CountUp from "@/components/CountUp";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import type { BossBattle } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";

export interface Hit {
  damage: number;
  xp: number;
  coins: number;
  /** How many approvals this hit adds together */
  quests: number;
  /** How many of them were good deeds, which light a window in the city of everybody */
  windows: number;
}

const IMPACT = 0.85;

/**
 * The one big moment: friends approved a quest, so the player flies into the boss.
 * Shown once per approval. With reduced motion it opens on the result.
 */
export default function HitOverlay({
  hit,
  battle,
  user,
  onClose,
}: {
  hit: Hit;
  battle: BossBattle;
  user: { displayName?: string | null; avatarUrl?: string | null; equippedFrameValue?: string | null };
  onClose: () => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const wide = useWide();
  const [landed, setLanded] = useState(reduced);
  const [mood, setMood] = useState<BossMood>("idle");
  const shake = useAnimationControls();
  const button = useRef<HTMLButtonElement>(null);

  const before = Math.min(battle.maxHp, battle.hp + hit.damage);
  const hp = landed ? battle.hp : before;

  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  useEffect(() => {
    if (reduced) return;
    const timers = [
      setTimeout(() => {
        setLanded(true);
        setMood("hit");
        buzz([35, 30, 70]);
        shake.start({ x: [0, -14, 11, -7, 4, 0], y: [0, 8, -6, 3, 0, 0], transition: { duration: 0.45 } });
        confetti({
          particleCount: 90,
          startVelocity: 38,
          spread: 360,
          gravity: 1.1,
          ticks: 90,
          scalar: 1.15,
          shapes: ["square"],
          origin: { x: 0.5, y: 0.38 },
          colors: ["#C8FF3D", "#FF3D8B", "#FFFFFF"],
          zIndex: 320,
        });
      }, IMPACT * 1000),
      setTimeout(() => setMood(battle.defeated ? "defeated" : "idle"), IMPACT * 1000 + 650),
    ];
    return () => timers.forEach(clearTimeout);
  }, [reduced, battle.defeated, shake]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hit-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[300]"
    >
      <CityScene sky="clear" className="h-full">
        <motion.div animate={shake} className="mx-auto flex h-full max-w-md flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))] lg:max-w-3xl">
          <div className="text-center">
            <p className="font-display text-xl font-extrabold [text-shadow:0_2px_10px_rgba(0,0,0,.5)] lg:text-3xl">{battle.boss.name}</p>
            <HpBar hp={hp} max={battle.maxHp} className="mt-3 lg:h-7" />
          </div>

          <div className="relative flex flex-1 items-center justify-center">
            <Boss
              id={battle.boss.id}
              mood={reduced ? (battle.defeated ? "defeated" : "idle") : mood}
              health={hp / battle.maxHp}
              className="h-[min(44vh,340px)] w-auto lg:h-[min(52vh,30rem)]"
            />
            {!reduced && !landed && (
              <motion.div
                initial={{ y: "46vh", scale: 1.5, rotate: -30 }}
                animate={{ y: [null, "50vh", "-1vh"], scale: [1.5, 1.6, 0.55], rotate: [-30, -40, 340] }}
                transition={{ duration: IMPACT, times: [0, 0.45, 1], ease: ["easeOut", [0.7, 0, 1, 0.6]] }}
                className="absolute rounded-full shadow-[0_0_40px_12px_rgba(200,255,61,0.7)] ring-4 ring-[#C8FF3D]"
              >
                <UserAvatar user={user} size={wide ? 104 : 72} linkToProfile={false} />
              </motion.div>
            )}
            {landed && (
              <motion.span
                initial={reduced ? false : { scale: 0.3, x: 0, y: 0, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, x: wide ? 130 : 74, y: wide ? 120 : 104, rotate: -8, opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 15 }}
                className="absolute font-display text-[3.6rem] lg:text-[5.6rem] font-black leading-none text-[#C8FF3D] tnum [-webkit-text-stroke:2px_#14170A] [paint-order:stroke_fill] [text-shadow:0_5px_0_#14170A]"
              >
                -{hit.damage}
              </motion.span>
            )}
          </div>

          <motion.div
            initial={false}
            animate={{ opacity: landed ? 1 : 0, y: landed ? 0 : 24 }}
            transition={{ duration: 0.4, delay: reduced ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-3xl bg-black/65 p-5 text-center backdrop-blur-md lg:mx-auto lg:w-full lg:max-w-md"
          >
            <h2 id="hit-title" className="font-display text-lg font-extrabold leading-tight">
              {battle.defeated ? `${battle.boss.name} уналаа!` : hit.quests > 1 ? `${hit.quests} quest батлагдлаа` : "Найзууд чинь баталлаа"}
            </h2>
            <div className="mt-3 flex items-center justify-center gap-6 font-display text-xl font-bold">
              <span className="inline-flex items-center gap-1.5 text-[#C8FF3D]">
                <Zap size={20} fill="currentColor" aria-hidden="true" />
                {landed && <CountUp value={hit.xp} prefix="+" delay={0.5} />} XP
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#FFC83D]">
                <Coins size={20} aria-hidden="true" />
                {landed && <CountUp value={hit.coins} prefix="+" delay={0.7} />}
              </span>
            </div>
            {hit.windows > 0 && (
              <p className="mt-3.5 flex items-center justify-center gap-3 text-[15px] font-semibold leading-snug">
                <span className="star h-[1.4rem] w-[1.05rem] flex-shrink-0 rounded-[3px] bg-[#FFD37A] shadow-[0_0_16px_5px_rgba(255,184,77,.55)]" aria-hidden="true" />
                {hit.windows > 1 ? `Гэрэлт хотод чиний ${hit.windows} цонх аслаа` : "Гэрэлт хотод чиний цонх аслаа"}
              </p>
            )}
            <div className="mt-4 flex gap-3">
              {battle.canClaim && (
                <Link href={`/lobbies/${battle.lobby.id}`} onClick={onClose} className="btn-game btn-gold flex-1">
                  Шагнал авах
                </Link>
              )}
              <button ref={button} onClick={onClose} className="btn-game flex-1">
                Үргэлжлүүлэх
              </button>
            </div>
          </motion.div>
        </motion.div>
      </CityScene>
    </motion.div>
  );
}
