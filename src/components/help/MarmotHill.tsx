"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import CityScene from "@/components/boss/CityScene";
import { ink } from "@/components/pair/PetArt";
import { everyMinute } from "@/lib/clock";
import { buzz } from "@/lib/haptics";
import { talkOf } from "@/lib/help-talk";
import { useHoliday } from "@/lib/holiday-dress";
import Marmot, { type MarmotMood } from "./Marmot";

/** Hour and month in Mongolia, as «14-12». The HTML of the page is made for a day in May. */
const clock = () => {
  const now = new Date(Date.now() + 288e5);
  return `${now.getUTCHours()}-${now.getUTCMonth() + 1}`;
};

/** A hole in the ground with somebody in it, or not. Its box is 160 by 150. */
export function Burrow({ up, snow, enter = false, children }: { up: boolean; snow: boolean; enter?: boolean; children: React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 160 150" className="block w-full overflow-visible" aria-hidden="true">
      <clipPath id={id}><path d="M-60 -160 H220 V118 H128 A48 14 0 0 1 32 118 H-60 Z" /></clipPath>
      <g className="pointer-events-auto">
        <path d="M10 126 C14 106 40 98 80 98 C120 98 146 106 150 126 Z" fill={snow ? "#DDE8FA" : "#8A5E3B"} {...ink} />
        <ellipse cx="80" cy="118" rx="48" ry="14" fill="#150D22" {...ink} />
        <g clipPath={`url(#${id})`}>
          <g className={`guide-pop ${enter ? "guide-enter" : ""}`} style={{ transform: up ? "none" : "translateY(150px)" }}>
            <g transform="translate(11 -12) scale(1.150)">{children}</g>
          </g>
        </g>
        <path d="M10 126 C12 115 25 110 32 118 A48 14 0 0 0 128 118 C135 110 148 115 150 126 C158 140 122 148 80 148 C38 148 2 140 10 126 Z" fill={snow ? "#F6FAFF" : "#A87449"} {...ink} />
        <path d={snow ? "M24 134 C32 139 44 141 54 142 M112 141 C122 140 130 137 136 133" : "M24 131 l7 4 M50 140 l8 1 M106 141 l8 -2 M130 133 l6 -4"} fill="none" stroke={snow ? "#B9CFEF" : "#7A4F2E"} strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Three burrows: near at the right, at the left, and far away */
const HOLES = [
  "right-[3%] bottom-[1.9rem] w-[10.2rem] lg:right-[6%] lg:bottom-8 lg:w-[17rem]",
  "left-[4%] bottom-[2.6rem] w-[6.6rem] lg:left-auto lg:right-[36%] lg:bottom-12 lg:w-44",
  "left-[25%] bottom-[5.9rem] w-[4.4rem] lg:left-auto lg:right-[29%] lg:bottom-[9.6rem] lg:w-24",
];
/** One of the two others */
const otherHole = (hole: number) => (hole + 1 + Math.floor(Math.random() * 2)) % HOLES.length;

/** Words come one after the other, like somebody says them. They keep their places from the start, so nothing moves. */
export const Said = ({ children }: { children: string }) => (
  <span key={children}>
    {children.split(" ").map((word, i) => <span key={i} className="guide-word" style={{ animationDelay: `${i * 60}ms` }}>{word} </span>)}
  </span>
);

/**
 * The top of the help page: the steppe with a marmot who talks. A press on him or on his words, and he comes out of another burrow with the next thing to say.
 * While somebody searches there is only a strip of sky left, so the answers get the screen.
 */
export default function MarmotHill({ bar, title, small }: { bar: React.ReactNode; title: string; small: boolean }) {
  const holiday = useHoliday()?.id ?? null;
  const [hour, month] = useSyncExternalStore(everyMinute, clock, () => "12-5").split("-").map(Number);
  const [now, setNow] = useState({ hole: 0, line: 0, up: true });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const talk = talkOf({ hour, month, holiday });
  const words = talk[now.line % talk.length];
  const snow = month >= 11 || month <= 3;
  const night = hour >= 22 || hour < 5;
  const mood: MarmotMood = night && now.line % 3 === 2 ? "sleepy" : now.line % talk.length === 1 ? "happy" : "calm";

  /** Down he goes, and up again where somebody looked or somewhere else */
  function next(hole?: number) {
    clearTimeout(timer.current);
    const to = hole === undefined || hole === now.hole ? otherHole(now.hole) : hole;
    buzz(10);
    setNow((n) => ({ ...n, line: n.line + 1, up: false }));
    timer.current = setTimeout(() => setNow((n) => ({ ...n, hole: to, up: true })), 230);
  }

  return (
    <div className="relative lg:mx-auto lg:max-w-6xl lg:px-8 lg:pt-5">
      <CityScene land="steppe" sky="season" tree={false} moon={!small} wordsLeft className={`transition-[height] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:rounded-[2rem] ${small ? "h-14 lg:h-16" : "h-[20rem] lg:h-[25rem]"}`}>
        {bar}
        <div className={`transition-opacity duration-200 ${small ? "pointer-events-none opacity-0" : ""}`} inert={small}>
          <h1 className="max-w-[17rem] px-4 pt-1 font-display text-[2.15rem] font-black leading-[1.05] [text-shadow:0_3px_18px_rgba(0,0,0,.45)] lg:max-w-xl lg:px-10 lg:pt-4 lg:text-6xl">{title}</h1>
          {HOLES.map((place, i) => (
            <div key={i} onClick={() => next(i)} className={`pointer-events-none absolute cursor-pointer ${place}`}>
              <Burrow up={now.up && now.hole === i} snow={snow} enter={i === 0 && now.line === 0}>
                <Marmot mood={mood} wave={now.line % 4 === 0} lamp={hour >= 17 || hour < 9} scarf={snow} />
              </Burrow>
            </div>
          ))}
        </div>
      </CityScene>
      {!small && (
        <button onClick={() => next()} className="press relative z-10 mx-4 -mt-8 mb-2.5 block min-h-[5.25rem] w-[calc(100%-2rem)] rounded-2xl border border-border bg-card px-4 pb-3 pt-[1.15rem] text-left shadow-[0_8px_18px_-12px_rgba(0,0,0,.55)] transition-colors hover:border-volt lg:absolute lg:bottom-8 lg:left-[4.5rem] lg:m-0 lg:w-[27rem]">
          <span className="absolute -top-3 left-3.5 rounded-lg bg-volt px-2.5 py-1 font-display text-[13px] font-extrabold leading-none text-ink">Мэргэн</span>
          <span className="block pr-6 text-[15px] font-medium leading-snug" aria-live="polite"><Said>{words}</Said></span>
          <ChevronDown size={20} strokeWidth={2.6} className="frame-bob absolute bottom-2.5 right-3 text-volt" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
