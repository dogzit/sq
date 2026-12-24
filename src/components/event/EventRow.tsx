import { Check, Gift } from "lucide-react";
import type { GameEvent } from "@/lib/events";
import Garland from "./Garland";

const INK = "#120E1F";
const MIDDLE = 170;

/** The plate of Tsagaan Sar: every finished quest lays one more layer of boov, and the last one brings the sweets. */
function Boov({ lit, count, gifts, className, label }: { lit: number; count: number; gifts: number[]; className: string; label: string }) {
  const ink = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 340 166" className={`w-full overflow-visible ${className}`} role="img" aria-label={label}>
      {/* A silver bowl of milk on a blue silk scarf */}
      <g transform="translate(46 134)">
        <path d="M-44 14 C-30 4 -12 20 4 10 C16 3 30 12 40 8 L44 22 C30 28 14 18 0 24 C-16 30 -30 18 -40 26 Z" fill="#2E8BFF" {...ink} />
        <path d="M-36 17 C-24 11 -10 24 6 16 C18 10 28 18 38 15" fill="none" stroke="#A9D4FF" strokeWidth="2.200" strokeLinecap="round" />
        <path d="M-24 -14 H24 C23 2 14 10 0 10 C-14 10 -23 2 -24 -14 Z" fill="#DCE4F2" {...ink} />
        <path d="M-9 9 H9 L11 14 H-11 Z" fill="#B9C4DA" {...ink} />
        <ellipse cy="-14" rx="24" ry="6.500" fill="#fff" {...ink} />
        <path d="M-17 -3 C-8 1 8 1 17 -3" fill="none" stroke="#8D9BB8" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
      </g>
      {/* Buuz that nobody can wait for */}
      <g transform="translate(294 138)">
        <g className="frame-bob" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round">
          <path d="M-14 -32 C-19 -37 -9 -42 -14 -48 M0 -40 C-5 -45 5 -50 0 -56 M14 -32 C9 -37 19 -42 14 -48" />
        </g>
        {[[-16, 0], [16, 0], [0, -11]].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d="M-18 9 C-20 -4 -10 -12 -3 -14 C-2 -18 2 -18 3 -14 C10 -12 20 -4 18 9 C10 14 -10 14 -18 9 Z" fill="#FFF4E0" {...ink} />
            <path d="M0 -13 V-4 M-6 -10 C-8 -5 -10 -2 -12 1 M6 -10 C8 -5 10 -2 12 1" fill="none" stroke="#D3A877" strokeWidth="2.200" strokeLinecap="round" />
          </g>
        ))}
        <path d="M-40 8 H40 C38 20 26 25 0 25 C-26 25 -38 20 -40 8 Z" fill="#E3213F" {...ink} />
        <path d="M-31 15 H31" stroke="#FFD564" strokeWidth="2.600" strokeLinecap="round" strokeDasharray="5 5" />
      </g>
      <ellipse cx={MIDDLE} cy="152" rx="80" ry="9" fill="#E8EEF9" {...ink} />
      <path d="M112 153 C130 159 210 159 228 153" fill="none" stroke="#AEBBD3" strokeWidth="2.400" strokeLinecap="round" />
      {Array.from({ length: count }, (_, i) => {
        const on = i < lit;
        const half = 66 - i * 5.5;
        const y = 126 - i * 22;
        return (
          <g key={i}>
            <rect x={MIDDLE - half} y={y} width={half * 2} height="22" rx="11" fill={on ? (i % 2 ? "#F0B45C" : "#E39A3B") : "currentColor"} fillOpacity={on ? 1 : 0.07} stroke={on ? INK : "currentColor"} strokeOpacity={on ? 1 : 0.4} strokeWidth="2.400" strokeDasharray={on ? undefined : "5 5"} />
            {on ? (
              <>
                <path d={`M${MIDDLE - half + 11} ${y + 5.500} H${MIDDLE + half - 16}`} stroke="#FFE2AE" strokeWidth="2.600" strokeLinecap="round" />
                {/* The stamp that is pressed into every boov */}
                {[-1, 1].map((side) => (
                  <path key={side} transform={`translate(${MIDDLE + side * (half - 20)} ${y + 12.500})`} d="M-7 3 V-3 H5 V2.500 H-1.500 V0" fill="none" stroke="#8F4A12" strokeWidth="2" strokeLinecap="square" />
                ))}
                <Check x={MIDDLE - 9} y={y + 2.500} width={18} height={18} stroke={INK} strokeWidth={4} />
              </>
            ) : (
              <text x={MIDDLE} y={y + 16} textAnchor="middle" fontSize="14" fontWeight="800" fill="currentColor" fillOpacity="0.8" fontFamily="var(--font-tektur), sans-serif">{i + 1}</text>
            )}
            {gifts.includes(i + 1) && (
              <g transform={`translate(${MIDDLE + half + 15} ${y + 11})`}>
                <circle r="12" fill={on ? "#FFC83D" : "#2B2640"} stroke={on ? INK : "#FFC83D"} strokeWidth="2.200" />
                <Gift x={-7.5} y={-7.5} width={15} height={15} stroke={on ? INK : "#FFC83D"} strokeWidth={2.4} />
              </g>
            )}
          </g>
        );
      })}
      {lit >= count && (
        <g transform={`translate(${MIDDLE} ${148 - count * 22})`}>
          <path d="M-26 0 L-21 -13 L-7 -10 L-9 0 Z M8 0 L10 -13 L25 -11 L25 0 Z" fill="#fff" {...ink} />
          <path d="M-13 -17 L-23 -24 V-10 Z M13 -17 L23 -24 V-10 Z" fill="#FF8AC4" {...ink} />
          <circle cy="-15" r="13" fill="#FF3D8B" {...ink} />
          <path d="M-7 -19 C-5 -23 -1 -24 2 -24" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** How far somebody is in an event: lamps on a wire, layers of boov or hearts on a string. */
export default function EventRow({ event, lit, className = "" }: { event: GameEvent; lit: number; className?: string }) {
  const count = event.quests.length;
  const gifts = event.rewards.map((r) => r.need);
  if (event.look.row === "boov") return <Boov lit={lit} count={count} gifts={gifts} className={className} label={`${count} quest-ээс ${lit} нь хийгдсэн`} />;
  return <Garland lit={lit} count={count} gifts={gifts} hearts={event.look.row === "hearts"} className={className} />;
}
