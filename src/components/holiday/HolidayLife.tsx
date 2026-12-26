"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { everyMinute } from "@/lib/clock";
import { buzz } from "@/lib/haptics";
import { dress, rememberBirthday, tryOn, useHoliday, useTrying } from "@/lib/holiday-dress";
import { birthdayKey, type Holiday, type HolidayId } from "@/lib/holidays";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { useSnowman } from "@/lib/snowman";
import { useUser } from "@/lib/swr";
import Friend from "./Friend";
import { SnowBank } from "./SnowBank";
import SnowmanBuild from "./SnowmanBuild";

/** Here people look closely: at a map, a camera or a board with pieces */
const NO_SKY = /^\/(map|pushups|admin|games\/)/;
/** Here the friend of the day has a place of its own */
const NO_VISIT = /^\/holidays/;

/** What falls, behind the page, before it and on its cards */
function Sky({ id, page }: { id: HolidayId; page: string }) {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const sky = useRef<{ turn: () => void; end: () => void }>(null);

  useEffect(() => {
    let gone = false;
    // The page itself comes first
    const t = setTimeout(async () => {
      const { startSky } = await import("@/lib/holiday-sky");
      if (!gone) sky.current = startSky(id, { back: back.current!, front: front.current!, ground: ground.current! });
    }, 500);
    return () => {
      gone = true;
      clearTimeout(t);
      sky.current?.end();
      sky.current = null;
    };
  }, [id]);
  useEffect(() => sky.current?.turn(), [page]);

  return (
    <>
      <canvas ref={back} data-air="" aria-hidden="true" className="holiday-air pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh w-full print:hidden" />
      <div data-air="" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden print:hidden"><canvas ref={ground} className="absolute left-0 w-full" /></div>
      <canvas ref={front} data-air="" aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-30 h-lvh w-full print:hidden" />
    </>
  );
}

type Side = "left" | "right";

/** The snowman builds himself, ball by ball. The balls come from the middle of the page. */
function SelfMade({ side, onDone }: { side: Side; onDone: () => void }) {
  const mine = useSnowman();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const at = [[1, 100], [2, 1500], [3, 2450], [4, 3400]].map(([n, ms]) => setTimeout(() => setStep(n), ms));
    const t = setTimeout(onDone, 4900);
    return () => [...at, t].forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- he is built once
  }, []);
  return (
    <svg viewBox="-2 -16 124 150" className="block w-full overflow-visible" aria-hidden="true">
      <SnowmanBuild step={step} look={mine} side={side === "left" ? 1 : -1} />
    </svg>
  );
}

const CONTROLS = "a, button, input, textarea, select, label, [role=button], [role=radio], [role=tab]";
/** Would somebody in this place stand before a button? A card is large enough to share a corner. */
function inTheWay({ left, right, top, bottom }: DOMRect) {
  const found = new Set<Element>();
  for (const x of [0.1, 0.5, 0.9]) {
    for (const y of [0.05, 0.35, 0.65, 0.95]) {
      for (const el of document.elementsFromPoint(left + (right - left) * x, top + (bottom - top) * y)) {
        const control = el.closest(CONTROLS);
        if (control && !control.closest("[data-visitor]")) found.add(control);
      }
    }
  }
  return [...found].some((el) => {
    const b = el.getBoundingClientRect();
    return ((Math.min(right, b.right) - Math.max(left, b.left)) * (Math.min(bottom, b.bottom) - Math.max(top, b.top))) / (b.width * b.height) > 0.2;
  });
}

/**
 * When the page has been quiet for a while, the friend of the day comes up behind the bar at the bottom. It goes as soon as the page moves.
 * Only for the eye: the same friend stands on the first page and on the page of the holidays, where everybody can reach it.
 */
function Visitor({ holiday, page }: { holiday: Holiday; page: string }) {
  const mine = useSnowman();
  const places = useRef<Record<Side, HTMLDivElement | null>>({ left: null, right: null });
  const visits = useRef(0);
  const [visit, setVisit] = useState<{ n: number; side: Side } | null>(null);
  const [words, setWords] = useState<string | null>(null);
  const said = useRef(0);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const free = (s: Side) => !!places.current[s] && !inTheWay(places.current[s].getBoundingClientRect());
    const come = () => {
      const side = (["left", "right"] as const).find(free);
      if (!side) return void (t = setTimeout(come, 5000));
      setVisit({ n: ++visits.current, side });
      // Something may still come in under its feet
      const stay = () => void (t = setTimeout(() => (free(side) ? stay() : moved()), 1200));
      stay();
    };
    const moved = () => {
      setVisit(null);
      setWords(null);
      clearTimeout(t);
      t = setTimeout(come, visits.current ? 20_000 : 4_500);
    };
    moved();
    window.addEventListener("scroll", moved, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", moved);
    };
  }, [page]);
  useEffect(() => {
    if (!words) return;
    const t = setTimeout(() => setWords(null), 4500);
    return () => clearTimeout(t);
  }, [words]);

  const builds = holiday.id === "newyear" && visit?.n === 1;
  return (["left", "right"] as const).map((side) => (
    <div
      key={side}
      ref={(el) => void (places.current[side] = el)}
      data-visitor=""
      className={`pointer-events-none fixed bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-[35] aspect-[124/150] w-[4.6rem] lg:bottom-1 lg:w-24 print:hidden ${side === "left" ? "left-3 lg:left-[16.5rem] xl:left-[17.5rem]" : "right-3 lg:right-6 xl:right-[23rem]"}`}
      aria-hidden="true"
    >
      <AnimatePresence>
        {visit?.side === side && (
          <motion.div initial={builds ? false : { y: "135%" }} animate={{ y: 0 }} exit={{ y: "135%", transition: { duration: 0.3, ease: "easeIn" } }} transition={{ type: "spring", stiffness: 210, damping: 17 }}>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                buzz();
                setWords(holiday.says[said.current++ % holiday.says.length]);
              }}
              className="press pointer-events-auto block w-full"
            >
              {builds ? <SelfMade side={side} onDone={() => setWords(holiday.wish)} /> : <Friend id={holiday.id} snowman={mine} className="block w-full" />}
            </button>
            <AnimatePresence>
              {words && (
                <motion.p
                  key={words}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                  className={`absolute bottom-[62%] w-max max-w-[14rem] rounded-2xl bg-white px-3.5 py-2.5 text-[14px] font-semibold leading-snug text-[#1B1230] shadow-xl ${side === "left" ? "left-[88%] origin-bottom-left rounded-bl-sm" : "right-[88%] origin-bottom-right rounded-br-sm"}`}
                >
                  {words}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  ));
}

/** Somebody looks at the dress of another day. One press brings today back. */
function TryPill() {
  const holiday = useTrying();
  if (!holiday) return null;
  return (
    <button
      onClick={() => tryOn(null)}
      aria-label={`Туршилтыг дуусгах: ${holiday.name}`}
      className="press fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] right-3 z-[36] flex h-11 animate-in fade-in slide-in-from-bottom-4 items-center gap-2 rounded-full bg-foreground pl-4 pr-3 text-sm font-bold text-background shadow-xl duration-300 lg:bottom-6 lg:right-6 print:hidden"
    >
      {holiday.name} <X size={18} strokeWidth={2.6} aria-hidden="true" />
    </button>
  );
}

const FIREWORKS = "holiday-fireworks";

/** Once in every new year, the first time somebody opens the app in it */
async function fireworks() {
  const [year, ...day] = mongoliaDateKey().split("-");
  try {
    if (day.join("-") !== "01-01" || localStorage.getItem(FIREWORKS) === year || document.hidden) return;
    localStorage.setItem(FIREWORKS, year);
  } catch {
    return;
  }
  const { default: confetti } = await import("canvas-confetti");
  const colors = [["#FFC83D", "#FFF3B8"], ["#FF3D8B", "#FFB3D1"], ["#3DD9FF", "#D6F6FF"], ["#C8FF3D", "#F1FFCB"], ["#9B7BFF", "#DDD2FF"]];
  for (let i = 0; i < 12; i++) {
    setTimeout(() => {
      confetti({ particleCount: 70, spread: 360, startVelocity: 24 + (i % 3) * 6, ticks: 90, gravity: 0.6, decay: 0.92, scalar: 0.8, origin: { x: 0.12 + ((i * 0.37) % 0.76), y: 0.12 + ((i * 0.23) % 0.34) }, colors: colors[i % colors.length], disableForReducedMotion: true });
    }, 600 + i * 420);
  }
}

/** Everything that a holiday brings to all pages. It also keeps the calendar right while a page stays open. */
export default function HolidayLife() {
  const holiday = useHoliday();
  const page = usePathname();
  const { user } = useUser();
  const [rest, setRest] = useState(false);

  useEffect(() => {
    const look = () => {
      dress();
      void fireworks();
    };
    look();
    return everyMinute(look);
  }, []);
  useEffect(() => {
    if (user) rememberBirthday(birthdayKey(user.birthDate));
  }, [user]);

  // For the snow on the bars: has the page been quiet for some seconds?
  useEffect(() => {
    if (!holiday) return;
    let t: ReturnType<typeof setTimeout>;
    const moved = () => {
      setRest(false);
      clearTimeout(t);
      t = setTimeout(() => setRest(true), 2500);
    };
    moved();
    window.addEventListener("scroll", moved, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", moved);
    };
  }, [holiday, page]);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-rest", rest);
  }, [rest]);

  return (
    <>
      {holiday && !NO_SKY.test(page) && (
        <>
          <Sky key={holiday.id} id={holiday.id} page={page} />
          {!NO_VISIT.test(page) && <Visitor key={`v${holiday.id}`} holiday={holiday} page={page} />}
          {/* A computer has no bar at the bottom, so there the snow lies on the edge of the window */}
          <div className="fixed bottom-0 left-60 right-0 z-[34] hidden h-0 lg:block xl:left-64"><SnowBank /></div>
        </>
      )}
      <TryPill />
    </>
  );
}
