"use client";

import { HANGS } from "@/lib/holiday-shapes";
import { useHoliday } from "@/lib/holiday-dress";
import type { HolidayId } from "@/lib/holidays";
import Drawn from "./Drawn";

export const LAMPS = ["#FF5266", "#FFC83D", "#3DD9FF", "#7CFFA8", "#FF8AD0"];
/** One bow is 160 wide and has five places on its curve. What hangs in the middle hangs lowest. */
export const BOWS = Array.from({ length: 10 }, (_, i) => -600 + i * 160);
export const ON_BOW = [1, 2, 3, 4, 5].map((k) => k / 6).map((t) => ({ x: t * 160, y: Math.round((48 * t * (1 - t) - 8 * ((1 - t) ** 2 + t ** 2)) * 10) / 10, turn: Math.round((0.5 - t) * 36) }));

/** Everything that hangs on the wire, for a picture whose middle is x = 200. New Year has lamps that blink. */
export function Hanging({ id, wire, phone = false }: { id: HolidayId; wire: string; phone?: boolean }) {
  const things = id === "newyear" ? null : HANGS[id];
  return BOWS.map((x, b) => (
    // A phone sees only the four in the middle
    <g key={x} transform={`translate(${x} 0)`} className={phone && (x < -200 || x > 440) ? "max-sm:hidden" : undefined}>
      <path d="M0 -8 Q80 20 160 -8" fill="none" stroke={wire} strokeWidth={things ? 1.5 : 2} />
      {ON_BOW.map((p, i) => {
        const n = b * 5 + i;
        if (!things) {
          const lamp = LAMPS[n % LAMPS.length];
          return (
            <g key={i} transform={`translate(${p.x} ${p.y})`} className={i % 2 ? "" : "star"}>
              <circle cy="8" r="10" fill={lamp} opacity="0.2" />
              <path d="M-2 0 H2 V3 H-2 Z" fill={wire} />
              <path d="M0 14 C-6 10 -5 3 0 3 C5 3 6 10 0 14 Z" fill={lamp} />
            </g>
          );
        }
        const { shape, down, size = 1 } = things[n % things.length];
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.turn})`}>
            <g className="hang" style={{ animationDelay: `${-(n % 7) * 0.7}s` }}>
              {down > 0 && <path d={`M0 0V${down * size * 0.4}`} stroke={wire} strokeWidth="1" />}
              <g transform={`scale(${size}) translate(0 ${down})`}><Drawn shape={shape} /></g>
            </g>
          </g>
        );
      })}
    </g>
  ));
}

/** Hangs under the bar at the top, and leaves with the page when it is scrolled */
export default function HolidayString() {
  const holiday = useHoliday();
  if (!holiday) return null;
  return (
    <div key={holiday.id} className="pointer-events-none relative z-10 h-0 animate-in fade-in slide-in-from-top-6 duration-700 print:hidden" aria-hidden="true">
      <svg viewBox="-600 0 1600 40" preserveAspectRatio="xMidYMin slice" className="absolute inset-x-0 top-0 h-10 w-full">
        <Hanging id={holiday.id} wire="var(--muted-foreground)" phone />
      </svg>
    </div>
  );
}
