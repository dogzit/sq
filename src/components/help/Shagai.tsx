"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { motion, useReducedMotion } from "framer-motion";
import Sheet from "@/components/Sheet";
import { ink } from "@/components/pair/PetArt";
import { GUIDE, type Answer } from "@/lib/guide";
import { buzz } from "@/lib/haptics";
import { readShagai, SHAGAI } from "@/lib/help-toys";

const WIDE = "M13 5 C18 1 22 5 25 6 C28 5 33 1 37 5 C42 9 39 16 37 20 C36 23 36 26 38 29 C41 35 41 42 36 44 C31 46 28 42 25 41 C22 42 18 46 13 44 C8 42 9 35 12 29 C13 26 13 23 12 20 C10 16 8 9 13 5Z";
const bone = { ...ink, strokeWidth: 2.2, fill: "#F6E3BE" } as const;
const mark = { fill: "none", stroke: "#A97C43", strokeWidth: 2, strokeLinecap: "round" } as const;

/** The four sides, in the order of SHAGAI: two narrow ones, with an ear and flat, and two wide ones, round and hollow */
const SIDES = [
  <><path d="M17 5 C21 1 29 2 31 7 C33 11 29 15 29 19 C29 24 35 26 35 33 C35 40 31 45 25 45 C18 45 14 41 14 35 C14 30 20 28 20 23 C20 18 14 16 14 11 C14 8 15 6 17 5Z" {...bone} /><path d="M24 8 C19 14 29 20 24 27 C20 32 26 36 28 40" {...mark} strokeWidth="3" /></>,
  <><path d="M16 5 C20 2 29 2 33 5 C35 9 33 14 33 19 C33 25 35 31 33 42 C28 46 20 46 15 42 C13 32 15 25 15 19 C15 14 14 9 16 5Z" {...bone} /><path d="M19 11 H29 M20 37 H28" {...mark} /></>,
  <><path d={WIDE} {...bone} /><path d="M19 13 C23 10 28 10 31 14 C34 21 34 28 31 35 C28 38 22 38 19 35 C16 28 16 20 19 13Z" fill="#FFF6E2" /><path d="M21 17 C19.500 21 19.500 26 21 30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>,
  <><path d={WIDE} {...bone} /><path d="M19 17 C22 13 28 13 31 17 C33 23 33 27 31 33 C28 37 22 37 19 33 C17 27 17 23 19 17Z" fill="#D8B27C" stroke="#A97C43" strokeWidth="1.8" /></>,
];
const TILT = [-14, 9, -5, 16];
const ALL = GUIDE.flatMap((c) => c.answers);

const toss = (n: number, not?: Answer) => {
  const others = ALL.filter((x) => x !== not);
  return { n, sides: Array.from({ length: 4 }, () => Math.floor(Math.random() * 4)), ask: others[Math.floor(Math.random() * others.length)] };
};

function Throw({ onAsk }: { onAsk: (x: Answer) => void }) {
  const [now, setNow] = useState(() => toss(1));
  const still = useReducedMotion();
  const said = readShagai(now.sides);

  useEffect(() => {
    const t = setTimeout(() => {
      buzz(said.best ? [20, 40, 20, 40, 60] : 15);
      if (said.best) confetti({ particleCount: 90, spread: 85, startVelocity: 34, origin: { y: 0.55 }, zIndex: 120, colors: ["#F6E3BE", "#FFC83D", "#C8FF3D", "#3DD9FF"], disableForReducedMotion: true });
    }, 620);
    return () => clearTimeout(t);
  }, [now.n, said.best]);

  return (
    <>
      {/* A rug of felt with the hammer pattern, as it lies in a ger */}
      <div className="relative overflow-hidden rounded-2xl">
        <svg viewBox="0 0 340 150" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs><pattern id="alkhan" width="20" height="14" patternUnits="userSpaceOnUse"><path d="M0 12 H4 V3 H16 V9 H10 V6.500 M16 9 V12 H20" fill="none" stroke="#F0B94A" strokeWidth="1.700" /></pattern></defs>
          <rect width="340" height="150" fill="#7E2436" />
          <rect width="340" height="14" fill="url(#alkhan)" /><rect y="136" width="340" height="14" fill="url(#alkhan)" />
        </svg>
        <ul className="relative flex justify-around px-3 pb-7 pt-8">
          {now.sides.map((side, i) => (
            <li key={`${now.n}-${i}`} className="w-1/4 text-center">
              <motion.svg
                viewBox="0 0 48 48"
                className="mx-auto block w-[4.1rem] drop-shadow-[0_5px_3px_rgba(0,0,0,.35)] lg:w-20"
                initial={still ? false : { y: -190, x: (i - 1.5) * -34, rotate: -520 + i * 130, opacity: 0 }}
                animate={{ y: 0, x: 0, rotate: TILT[i], opacity: 1 }}
                transition={{ type: "spring", stiffness: 150, damping: 14, delay: i * 0.06, opacity: { duration: 0.1, delay: i * 0.06 } }}
                aria-hidden="true"
              >
                {SIDES[side]}
              </motion.svg>
              <motion.span className="mt-1.5 block text-sm font-bold text-white" initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.62 }}>{SHAGAI[side]}</motion.span>
            </li>
          ))}
        </ul>
      </div>

      <motion.div key={now.n} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.25 }}>
        <div role="status">
          <p className="mt-4 font-display text-xl font-extrabold leading-tight">{said.name}</p>
          <p className="mt-1 leading-snug text-muted-foreground">{said.words}</p>
          <p className="mt-4 rounded-2xl bg-secondary p-4 font-semibold leading-snug"><span className="mb-1 block text-sm font-medium text-muted-foreground">Шагай чамд энэ асуултыг сонголоо:</span>{now.ask.q}</p>
        </div>
        <div className="mt-4 flex gap-3">
          <button onClick={() => setNow((t) => toss(t.n + 1, t.ask))} className="btn-game-outline flex-1 !px-2">Дахин хаях</button>
          <button onClick={() => onAsk(now.ask)} className="btn-game flex-[1.3] !px-2">Хариуг харах</button>
        </div>
      </motion.div>
    </>
  );
}

/** For who does not know what to ask: four ankle bones pick a question. Every opening is a new throw. */
export default function Shagai({ open, onClose, onAsk }: { open: boolean; onClose: () => void; onAsk: (x: Answer) => void }) {
  return <Sheet open={open} onClose={onClose} title="Шагай"><Throw onAsk={onAsk} /></Sheet>;
}
