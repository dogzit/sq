import { Check } from "lucide-react";

const LAMPS = ["#3DD9FF", "#FFC83D", "#FF3D8B", "#9B7BFF", "#C8FF3D"];
const HEARTS = ["#FF5C8D", "#FF9BD2", "#FF3D6E", "#C89BFF", "#FF7A5C"];
const LAMP = "M0 50 C-17 40 -17 10 0 10 C17 10 17 40 0 50 Z";
const HEART = "M0 52 C-31 34 -25 9 -11 9 C-5 9 0 13 0 18 C0 13 5 9 11 9 C25 9 31 34 0 52 Z";

/** A wire with one lamp for every quest, or a string with paper hearts. A finished quest lights the next one. `gifts` are the ones that bring something. */
export default function Garland({ lit, count = LAMPS.length, gifts = [], hearts = false, className = "" }: { lit: number; count?: number; gifts?: number[]; hearts?: boolean; className?: string }) {
  const colors = hearts ? HEARTS : LAMPS;
  const x = (i: number) => 32 + (i * 276) / (count - 1);
  return (
    <svg viewBox="0 0 340 92" className={`w-full overflow-visible ${className}`} role="img" aria-label={`${count} quest-ээс ${lit} нь хийгдсэн`}>
      <path d={`M-20 4 ${Array.from({ length: count }, (_, i) => `Q${x(i) - 34} ${i % 2 ? 26 : 34} ${x(i)} 20`).join(" ")} Q${x(count - 1) + 30} 34 360 4`} fill="none" stroke={hearts ? "#3A1030" : "#0E2A1E"} strokeWidth="5" strokeLinecap="round" />
      <path d={`M-20 4 ${Array.from({ length: count }, (_, i) => `Q${x(i) - 34} ${i % 2 ? 26 : 34} ${x(i)} 20`).join(" ")} Q${x(count - 1) + 30} 34 360 4`} fill="none" stroke={hearts ? "#FFC2E0" : "#2FA56C"} strokeWidth="2.4" strokeLinecap="round" />
      {Array.from({ length: count }, (_, i) => {
        const on = i < lit;
        const lamp = colors[i % colors.length];
        const big = gifts.includes(i + 1) ? 1.24 : 1;
        return (
          <g key={i} transform={`translate(${x(i)} 18) scale(${big})`}>
            {on && (
              <g opacity="0.32" fill={lamp}>
                <g className="star" style={{ animationDelay: `${-i * 0.8}s` }}><circle cy="28" r="29" opacity="0.5" /><circle cy="28" r="22" /></g>
              </g>
            )}
            <path d="M-6 0 H6 V10 H-6 Z" fill="#D9A441" stroke="#120E1F" strokeWidth="2.4" strokeLinejoin="round" />
            <path d={hearts ? HEART : LAMP} fill={on ? lamp : "#2B2640"} stroke={on ? "#120E1F" : lamp} strokeOpacity={on ? 1 : 0.55} strokeWidth="2.4" strokeLinejoin="round" />
            <path d={hearts ? "M-15 18 C-17 23 -16 28 -13 32" : "M-6.500 19 C-9 25 -8.500 32 -6 37"} fill="none" stroke="#fff" strokeOpacity={on ? 0.9 : 0.25} strokeWidth="2.8" strokeLinecap="round" />
            {on ? (
              <Check x={-9} y={20} width={18} height={18} stroke="#120E1F" strokeWidth={4} />
            ) : (
              <text y="35" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff" fillOpacity="0.8" fontFamily="var(--font-tektur), sans-serif">{i + 1}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
