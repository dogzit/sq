"use client";

import { useHoliday } from "@/lib/holiday-dress";

const INK = "#1B1230";
const GOLD = "#FFC83D";
const PAPER = { plain: ["#7C4DFF", "#A488FF", "#5A2FD0"], newyear: ["#E23B4E", "#F8707C", "#A91C36"] } as const;
/** Where the lid is. Open, it leans against the side of the box. */
const LID = { shut: "none", peek: "translate(0px, -19px) rotate(-3deg)", open: "translate(-70px, 30px) rotate(-72deg)" };
export type BoxState = keyof typeof LID;

/** A box with somebody in it, who peeks out until it opens. What comes out (`children`) stands behind its front wall. */
export default function GiftBox({ state = "peek", className = "", children }: { state?: BoxState; className?: string; children?: React.ReactNode }) {
  const [main, light, dark] = PAPER[useHoliday()?.id === "newyear" ? "newyear" : "plain"];
  return (
    <span className={`relative block ${className}`}>
      <svg viewBox="0 0 160 160" className="block w-full overflow-visible" aria-hidden="true">
        <ellipse cx="80" cy="151" rx="62" ry="6" fill="#000" opacity="0.3" />
        <path d="M27 82L35 58H125L133 82Z" fill="#150F28" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        {state === "peek" && (
          <g className="gift-peek">
            {[63, 97].map((x) => (
              <g key={x} className="pet-blink">
                <ellipse cx={x} cy="73" rx="10" ry="11" fill="#fff" />
                <g className="gift-look">
                  <circle cx={x} cy="73" r="5.600" fill={INK} />
                  <circle cx={x + 2} cy="70.500" r="1.900" fill="#fff" />
                </g>
              </g>
            ))}
          </g>
        )}
      </svg>
      {children && <span className="absolute inset-0">{children}</span>}
      <svg viewBox="0 0 160 160" className="pointer-events-none absolute inset-0 block w-full overflow-visible" aria-hidden="true">
        <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
          <path d="M27 78H133L129 144.500Q128.600 150 123 150H37Q31.400 150 31 144.500Z" fill={main} />
          <path d="M112 80H131L127.200 143.500Q126.800 148 122.500 148H108Z" fill={dark} stroke="none" opacity="0.6" />
          <path d="M69 78H91V150H69Z" fill={GOLD} strokeWidth="3.500" />
          <g className={`gift-lid ${state === "open" ? "gift-open" : ""}`} style={{ transform: LID[state] }}>
            <path d="M80 53C61 25 35 30 42 45C47 56 68 56 80 53C92 56 113 56 118 45C125 30 99 25 80 53Z" fill={GOLD} strokeWidth="3.500" />
            <path d="M66 47.500C58 43 52 42 49 44M94 47.500C102 43 108 42 111 44" fill="none" strokeWidth="3" strokeLinecap="round" />
            <rect x="18" y="54" width="124" height="27" rx="6" fill={main} />
            <path d="M24 60.500H136" stroke={light} strokeWidth="4.500" strokeLinecap="round" />
            <rect x="67" y="54" width="26" height="27" fill={GOLD} strokeWidth="3.500" />
            <rect x="70.500" y="45" width="19" height="14" rx="6" fill={GOLD} strokeWidth="3.500" />
          </g>
        </g>
      </svg>
    </span>
  );
}
