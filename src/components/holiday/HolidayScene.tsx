"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FALLS } from "@/lib/holiday-shapes";
import type { Holiday } from "@/lib/holidays";
import { buzz } from "@/lib/haptics";
import { changeSnowman, useSnowman } from "@/lib/snowman";
import Drawn from "./Drawn";
import Friend from "./Friend";
import { HAT_NAMES, Hat, SCARF_NAMES, Scarf } from "./Snowman";
import SnowmanBuild from "./SnowmanBuild";

// Fixed spots, so the picture stays the same: place in %, size in px
const SPOTS = [[5, 10, 26], [30, 6, 18], [49, 24, 22], [4, 47, 18], [66, 5, 20], [88, 9, 26], [38, 44, 16], [80, 72, 22]] as const;
const FLAKES = Array.from({ length: 22 }, (_, i) => ({ left: (i * 37) % 100, size: 3 + ((i * 7) % 4), time: 7 + ((i * 5) % 7), wait: -((i * 11) % 14), drift: ((i * 13) % 50) - 25 }));

/** The sky of the day with the things that fly in it, and the ground. White words can stand at the right. */
export function HolidaySky({ holiday, words = true }: { holiday: Holiday; words?: boolean }) {
  const { id, sky } = holiday;
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" style={{ background: `linear-gradient(180deg, ${sky[0]}, ${sky[1]})` }} aria-hidden="true">
      {id === "newyear"
        ? FLAKES.map((f, i) => <span key={i} className="flake" style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.time}s`, animationDelay: `${f.wait}s`, "--drift": `${f.drift}px` } as CSSProperties} />)
        : SPOTS.map(([x, y, size], i) => (
            <svg key={i} viewBox="-13 -13 26 26" width={size} height={size} className="frame-bob absolute opacity-85" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.7}s` }}>
              <g transform={`rotate(${((i * 47) % 50) - 25})`}><Drawn shape={FALLS[id][i % FALLS[id].length].shape} /></g>
            </svg>
          ))}
      <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[34%] w-full">
        <path d="M0 26C60 6 130 10 200 24C270 38 340 22 400 12V60H0Z" fill={id === "newyear" ? "#B9D2F2" : sky[0]} opacity={id === "newyear" ? 1 : 0.55} />
        <path d="M0 40C70 24 150 28 230 38C300 46 350 40 400 32V60H0Z" fill={id === "newyear" ? "#F4F9FF" : sky[0]} />
      </svg>
      {words && <div className="absolute inset-y-0 right-0 w-[85%]" style={{ background: `linear-gradient(270deg, ${sky[0]}F2, ${sky[0]}D9 58%, ${sky[0]}00)` }} />}
    </div>
  );
}

/** What the snowman still needs, and the button that gives it to him */
const STEPS = [
  { title: "Цасан хүн хийе!", text: "Дөрвөн даралт, нэг шинэ найз.", press: "Цас өнхрүүлэх" },
  { title: "Том нь бэлэн", text: "Дээр нь жаахан бага нэгийг тавья.", press: "Биеийг нь тавих" },
  { title: "Бараг хүн боллоо", text: "Толгойгүй бол юм бодож чадахгүй шүү дээ.", press: "Толгойг нь тавих" },
  { title: "Одоо амилуулъя", text: "Нүд, лууван хамар, шарф, малгай.", press: "Амилуулах" },
];

/** One press gives him the next hat or scarf. The button shows which one comes. */
function Wardrobe({ hat, scarf, onChange }: { hat: number; scarf: number; onChange: (what: "hat" | "scarf") => void }) {
  const next = { hat: (hat + 1) % HAT_NAMES.length, scarf: (scarf + 1) % SCARF_NAMES.length };
  const button = "press flex h-11 w-12 items-center justify-center rounded-2xl bg-white/20 transition-colors hover:bg-white/30";
  return (
    <div className="absolute left-3 top-3 z-10 flex animate-in fade-in zoom-in-75 gap-1.5 duration-500 @lg:left-5 @lg:top-5">
      <button onClick={() => onChange("hat")} aria-label={`Малгай солих: ${HAT_NAMES[next.hat]}`} title="Малгай солих" className={button}>
        <svg key={next.hat} viewBox="34 -24 60 50" className="h-8 w-9 animate-in zoom-in-50 duration-300" aria-hidden="true"><Hat which={next.hat} /></svg>
      </button>
      <button onClick={() => onChange("scarf")} aria-label={`Шарф солих: ${SCARF_NAMES[next.scarf]}`} title="Шарф солих" className={button}>
        <svg key={next.scarf} viewBox="34 30 52 44" className="h-8 w-9 animate-in zoom-in-50 duration-300" aria-hidden="true"><Scarf which={next.scarf} /></svg>
      </button>
    </div>
  );
}

/** A small jump of joy */
const hop = (el: Element | null | undefined) =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  el?.animate(
    [{ transform: "none" }, { transform: "scale(1.07, 0.9)", offset: 0.12 }, { transform: "translateY(-11%) scale(0.96, 1.05)", offset: 0.4 }, { transform: "scale(1.06, 0.92)", offset: 0.72 }, { transform: "none" }],
    { duration: 620, easing: "ease-out" },
  );

/**
 * The friend of the day in its own weather, with the wish and something to do outside. It talks when somebody presses it.
 * The one of the New Year has to be built first: four presses. `children` are the ways on from here.
 */
export default function HolidayScene({ holiday, note, className = "", children }: { holiday: Holiday; note?: string; className?: string; children?: React.ReactNode }) {
  const mine = useSnowman();
  const friend = useRef<HTMLSpanElement>(null);
  const [talk, setTalk] = useState<{ line: string; n: number } | null>(null);
  const [changed, setChanged] = useState<"hat" | "scarf">();
  const said = useRef(0);
  const snowman = holiday.id === "newyear";
  const step = snowman && mine.step < 4 ? STEPS[mine.step] : null;

  useEffect(() => {
    if (!talk) return;
    const t = setTimeout(() => setTalk(null), 4500);
    return () => clearTimeout(t);
  }, [talk]);

  function build() {
    buzz([12, 420, 20]);
    changeSnowman({ step: mine.step + 1 });
  }
  function press() {
    if (step) return build();
    buzz();
    hop(friend.current);
    setTalk({ line: holiday.says[said.current % holiday.says.length], n: said.current++ });
  }
  function wear(what: "hat" | "scarf") {
    buzz();
    setChanged(what);
    changeSnowman({ [what]: (mine[what] + 1) % (what === "hat" ? HAT_NAMES : SCARF_NAMES).length });
  }

  return (
    <section aria-label={holiday.name} className={`relative isolate overflow-hidden rounded-[1.5rem] text-white @container ${className}`}>
      <HolidaySky holiday={holiday} />
      <div className="flex items-end gap-2 pl-2 pr-4 @lg:gap-6 @lg:pl-8 @lg:pr-8">
        <button onClick={press} aria-label={step ? step.press : `${holiday.friend}: ярих`} className={`w-[41%] max-w-[13rem] flex-shrink-0 pb-3 @lg:w-52 ${snowman && !step ? "pt-16 @lg:pt-14" : "pt-7"}`}>
          <span ref={friend} className="block origin-bottom">
            {snowman ? (
              <svg viewBox="-2 -16 124 150" className="block w-full overflow-visible" aria-hidden="true">
                {/* Where the snow waits to be rolled */}
                {mine.step === 0 && <path d="M22 126C24 108 40 104 52 108C64 100 88 106 98 126Z" fill="#fff" stroke="#A9C3E4" strokeWidth="2" className="animate-in fade-in" />}
                <SnowmanBuild step={mine.step} look={mine} changed={changed} />
              </svg>
            ) : (
              <Friend id={holiday.id} className="block w-full" />
            )}
          </span>
        </button>

        <div className="min-w-0 flex-1 self-center py-5">
          {/* The words and what the friend says take the same place, so nothing below them jumps */}
          <div className="grid *:[grid-area:1/1]">
            <div className={`transition-opacity duration-200 ${talk ? "opacity-0" : ""}`} aria-hidden={!!talk}>
              {note && <p className="mb-1 text-[13px] font-bold">{note}</p>}
              <h2 className="font-display text-[1.35rem] font-black leading-[1.1] [text-wrap:balance] @lg:text-4xl">{step?.title ?? holiday.wish}</h2>
              <p className="mt-2 text-[13px] font-medium leading-snug @lg:max-w-md @lg:text-base">{step?.text ?? holiday.idea}</p>
            </div>
            <div role="status" className="self-center">
              <AnimatePresence mode="popLayout">
                {talk && (
                  <motion.p
                    key={talk.n}
                    initial={{ opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ type: "spring", stiffness: 420, damping: 24 }}
                    className="relative w-fit origin-left rounded-2xl bg-white px-4 py-3 text-[15px] font-semibold leading-snug text-[#1B1230] before:absolute before:-left-1.5 before:top-1/2 before:h-3.5 before:w-3.5 before:-translate-y-1/2 before:rotate-45 before:rounded-[3px] before:bg-white @lg:max-w-md @lg:text-lg"
                  >
                    {talk.line}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="mt-3.5 flex flex-col items-start gap-2.5">
            {step ? <button onClick={build} className="btn-game !px-4 !py-3">{step.press}</button> : children}
          </div>
        </div>
      </div>
      {snowman && !step && <Wardrobe hat={mine.hat} scarf={mine.scarf} onChange={wear} />}
    </section>
  );
}
