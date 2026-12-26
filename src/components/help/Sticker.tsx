import type { ReactNode } from "react";
import type { Chapter } from "@/lib/guide";

const INK = "#1B1230";
const line = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...line, strokeWidth: 1.8, fill: "none" } as const;
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Two eyes and a smile around x y */
const Face = ({ x, y, wide = 4, size = 1.5 }: { x: number; y: number; wide?: number; size?: number }) => (
  <>
    <circle cx={x - wide} cy={y} r={size} fill={INK} /><circle cx={x + wide} cy={y} r={size} fill={INK} />
    <path d={`M${x - wide * 0.6} ${y + size * 1.9} Q${x} ${y + size * 3.6} ${x + wide * 0.6} ${y + size * 1.9}`} {...thin} strokeWidth={size * 1.1} />
  </>
);

/** `edge` is the outline: it gets the white border of a sticker that was cut out. The box is 48 by 48. */
const STICKERS: Record<Chapter["icon"] | "shagai", { edge: string; art: ReactNode }> = {
  start: {
    edge: "M34 4 C40 12 40 21 34 29 L37 34 L33 41 L28 35 L20 35 C19 40 13 43 7 43 C7 37 10 31 15 30 L14 22 L8 18 L15 13 L20 16 C23 9 28 5 34 4Z",
    art: (
      <>
        <path d="M15 30 C9 31 7 37 7 43 C13 43 19 41 20 35Z" fill="#FFC83D" {...line} />
        <path d="M20 17 L14 13 L8 18 L15 24Z M32 29 L37 34 L33 41 L26 34Z" fill="#FF3D8B" {...line} />
        <path d="M14.500 29.500 C13 18 20 6 39 5 C40 22 31 34 20 35.500Z" fill="#F1EFF9" {...line} />
        <path d="M30 6.600 C33 5.600 36 5.100 39 5 C39.200 8.500 38.900 11.500 38 14.500 C33.500 14 30.500 11 30 6.600Z" fill="#FF3D8B" {...line} />
        <circle cx="27" cy="19" r="4.400" fill="#3DD9FF" {...line} />
      </>
    ),
  },
  quest: {
    edge: "M28 3 L10 27 H20 L16 45 L38 19 H27 L32 3Z",
    art: (
      <>
        <path d="M28 3 L10 27 H20 L16 45 L38 19 H27 L32 3Z" fill="#C8FF3D" {...line} />
        <path d="M27.500 7.500 L15.500 23.500" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      </>
    ),
  },
  photo: {
    edge: "M15 13 L18 8 H30 L33 13 H40 C43 13 45 15 45 18 V36 C45 39 43 41 40 41 H8 C5 41 3 39 3 36 V18 C3 15 5 13 8 13Z",
    art: (
      <>
        <path d="M15 13 L18 8 H30 L33 13 H40 C43 13 45 15 45 18 V36 C45 39 43 41 40 41 H8 C5 41 3 39 3 36 V18 C3 15 5 13 8 13Z" fill="#9B7BFF" {...line} />
        <path d="M4.200 29 H43.800 V36 C43.800 38 42.500 39.800 40 39.800 H8 C5.500 39.800 4.200 38 4.200 36Z" fill="#7450E0" />
        <circle cx="24" cy="26" r="10.500" fill="#F1EFF9" {...line} />
        <circle cx="24" cy="26" r="6.600" fill="#2B2140" />
        <path d="M20.500 25 C21 22.600 22.800 21.500 24.500 21.500" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
        <circle cx="38" cy="19" r="2.200" fill="#FFC83D" {...line} strokeWidth="1.400" />
      </>
    ),
  },
  boss: {
    edge: "M10 15 L6 3 L17 9 C21 7.500 27 7.500 31 9 L42 3 L38 15 C43 21 44 29 40 35 C36 42 31 44 24 44 C17 44 12 42 8 35 C4 29 5 21 10 15Z",
    art: (
      <>
        <path d="M10 15 L6 3 L17 9 C21 7.500 27 7.500 31 9 L42 3 L38 15 C43 21 44 29 40 35 C36 42 31 44 24 44 C17 44 12 42 8 35 C4 29 5 21 10 15Z" fill="#FF3D8B" {...line} />
        <ellipse cx="24" cy="22" rx="9.500" ry="9" fill="#fff" {...line} />
        <circle cx="25.500" cy="23" r="4.800" fill={INK} /><circle cx="23.800" cy="21" r="1.700" fill="#fff" />
        <path d="M13.500 12.500 L34.500 12.500" stroke={INK} strokeWidth="2.800" strokeLinecap="round" />
        <path d="M13 35 L17 38 L20.500 34.500 L24 38 L27.500 34.500 L31 38 L35 35" {...thin} strokeWidth="2.200" />
      </>
    ),
  },
  team: {
    edge: `${disc(13, 19, 9.5)}${disc(35, 19, 9.5)}${disc(24, 31, 12.5)}`,
    art: (
      <>
        <circle cx="13" cy="19" r="9.500" fill="#3DD9FF" {...line} /><Face x={11.500} y={17} wide={3.300} size={1.300} />
        <circle cx="35" cy="19" r="9.500" fill="#FF8A3D" {...line} /><Face x={36.500} y={17} wide={3.300} size={1.300} />
        <circle cx="24" cy="31" r="12.500" fill="#C8FF3D" {...line} /><Face x={24} y={29.500} wide={4.600} size={1.800} />
      </>
    ),
  },
  class: {
    edge: "M17 11 C17 2 31 2 31 11 C37 13 39 18 39 24 L42 27 V38 L39 41 C39 43 37 45 34 45 H14 C11 45 9 43 9 41 L6 38 V27 L9 24 C9 18 11 13 17 11Z",
    art: (
      <>
        <path d="M18 13 C17 2 31 2 30 13" {...line} fill="none" strokeWidth="3" />
        <path d="M10 26 L6 28 V38 L10 40Z M38 26 L42 28 V38 L38 40Z" fill="#1D7FA6" {...line} />
        <path d="M9 24 C9 14 15 9.500 24 9.500 C33 9.500 39 14 39 24 V40 C39 43 37 45 34 45 H14 C11 45 9 43 9 40Z" fill="#3DB9FF" {...line} />
        <path d="M14 30 H34 V38 C34 40 33 41 31 41 H17 C15 41 14 40 14 38Z" fill="#7FD6FF" {...line} />
        <path d="M14 33.500 H34" {...thin} /><path d="M24 32 V36" stroke="#FFC83D" strokeWidth="3" strokeLinecap="round" />
        <Face x={24} y={20} wide={4.500} size={1.700} />
      </>
    ),
  },
  pair: {
    edge: "M24 44 C2 29 6 7 16.500 7 C21 7 23.500 10 24 13 C24.500 10 27 7 31.500 7 C42 7 46 29 24 44Z",
    art: (
      <>
        <path d="M24 44 C2 29 6 7 16.500 7 C21 7 23.500 10 24 13 C24.500 10 27 7 31.500 7 C42 7 46 29 24 44Z" fill="#FF7AB2" {...line} />
        <path d="M12 14 C10 16.500 9.500 19 10 22" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" fill="none" />
        <Face x={24} y={22} wide={6} size={2} />
        <ellipse cx="14.500" cy="26" rx="2.600" ry="1.600" fill="#E0336F" opacity=".6" /><ellipse cx="33.500" cy="26" rx="2.600" ry="1.600" fill="#E0336F" opacity=".6" />
      </>
    ),
  },
  daily: {
    edge: "M26 3 C28 11 39 17 39 29 C39 39 32 45 24 45 C16 45 9 39 9 30 C9 23 13 20 14 13 C18 15 19 18 19.500 20 C23 15 26 10 26 3Z",
    art: (
      <>
        <path d="M26 3 C28 11 39 17 39 29 C39 39 32 45 24 45 C16 45 9 39 9 30 C9 23 13 20 14 13 C18 15 19 18 19.500 20 C23 15 26 10 26 3Z" fill="#FF7A2F" {...line} />
        <path d="M25 20 C27 25 33 28 33 35 C33 40 29 43.500 24 43.500 C19 43.500 15 40 15 35 C15 30 19 28 20 24 C22 25 22.500 26 23 27 C24 25 25 23 25 20Z" fill="#FFD25C" />
        <Face x={24} y={34.500} wide={4.200} size={1.600} />
      </>
    ),
  },
  coins: {
    edge: disc(24, 24, 20),
    art: (
      <>
        <circle cx="24" cy="24" r="20" fill="#FFC83D" {...line} />
        <circle cx="24" cy="24" r="15" fill="#FFDD7A" stroke="#C98A10" strokeWidth="2" />
        <path d="M26 12.500 L16.500 26 H22.500 L20.500 36 L31.500 21.500 H25 L27.500 12.500Z" fill="#C98A10" />
        <path d="M9.500 19 C11 14 14 11 18 9" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  games: {
    edge: "M14 13 H34 C42 13 46 24 45 34 C44.500 41 38 42 35 37 L32 33 H16 L13 37 C10 42 3.500 41 3 34 C2 24 6 13 14 13Z",
    art: (
      <>
        <path d="M14 13 H34 C42 13 46 24 45 34 C44.500 41 38 42 35 37 L32 33 H16 L13 37 C10 42 3.500 41 3 34 C2 24 6 13 14 13Z" fill="#6E4BE8" {...line} />
        <path d="M14 18 V27 M9.500 22.500 H18.500" stroke={INK} strokeWidth="6.400" strokeLinecap="round" /><path d="M14 18 V27 M9.500 22.500 H18.500" stroke="#F1EFF9" strokeWidth="3.200" strokeLinecap="round" />
        <circle cx="31" cy="25" r="3" fill="#C8FF3D" {...line} strokeWidth="1.700" /><circle cx="37" cy="20" r="3" fill="#FF3D8B" {...line} strokeWidth="1.700" />
        <path d="M22 20 H26" stroke="#B9A4FF" strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
  },
  map: {
    edge: "M24 45 C24 45 8 30 8 19 C8 10 15 3 24 3 C33 3 40 10 40 19 C40 30 24 45 24 45Z",
    art: (
      <>
        <path d="M24 45 C24 45 8 30 8 19 C8 10 15 3 24 3 C33 3 40 10 40 19 C40 30 24 45 24 45Z" fill="#FF4D5E" {...line} />
        <circle cx="24" cy="19" r="9" fill="#fff" {...line} />
        <Face x={24} y={17.500} wide={3.600} size={1.500} />
        <path d="M13 13 C14.500 10 16.500 8 19 7" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  phone: {
    edge: "M16 3 H32 C35 3 37 5 37 8 V40 C37 43 35 45 32 45 H16 C13 45 11 43 11 40 V8 C11 5 13 3 16 3Z",
    art: (
      <>
        <path d="M16 3 H32 C35 3 37 5 37 8 V40 C37 43 35 45 32 45 H16 C13 45 11 43 11 40 V8 C11 5 13 3 16 3Z" fill="#3B3363" {...line} />
        <rect x="14.500" y="9" width="19" height="27" rx="2.500" fill="#C8FF3D" {...line} strokeWidth="1.800" />
        <Face x={24} y={20} wide={4.400} size={1.700} />
        <path d="M21 40.500 H27" stroke="#F1EFF9" strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
  },
  privacy: {
    edge: "M24 3 L41 9 V22 C41 34 34 41 24 45 C14 41 7 34 7 22 V9Z",
    art: (
      <>
        <path d="M24 3 L41 9 V22 C41 34 34 41 24 45 C14 41 7 34 7 22 V9Z" fill="#3DE394" {...line} />
        <path d="M24 5.300 L39 10.500 V22 C39 32.500 33 38.800 24 42.700Z" fill="#12A867" />
        <path d="M18 23 V18.500 C18 10.500 30 10.500 30 18.500 V23" {...line} fill="none" strokeWidth="5" /><path d="M18 23 V18.500 C18 10.500 30 10.500 30 18.500 V23" fill="none" stroke="#F1EFF9" strokeWidth="2" />
        <rect x="14.500" y="21.500" width="19" height="13.500" rx="3.500" fill="#FFC83D" {...line} />
        <path d="M24 26.500 V30" stroke={INK} strokeWidth="3.200" strokeLinecap="round" />
      </>
    ),
  },
  trouble: {
    edge: disc(24, 24, 20.5),
    art: (
      <>
        <path fillRule="evenodd" d={`${disc(24, 24, 20.5)}${disc(24, 24, 8.5)}`} fill="#fff" {...line} />
        <g fill="#FF4D5E" stroke={INK} strokeWidth="1.800" strokeLinejoin="round">
          {[45, 135, 225, 315].map((a) => <path key={a} transform={`rotate(${a} 24 24)`} d="M17.200 4.700 C21.500 3.200 26.500 3.200 30.800 4.700 L26.900 15.900 C25 15.300 23 15.300 21.100 15.900Z" />)}
        </g>
        <path fillRule="evenodd" d={`${disc(24, 24, 20.5)}${disc(24, 24, 8.5)}`} {...line} fill="none" />
      </>
    ),
  },
  shagai: {
    edge: "M13 5 C18 1 22 5 25 6 C28 5 33 1 37 5 C42 9 39 16 37 20 C36 23 36 26 38 29 C41 35 41 42 36 44 C31 46 28 42 25 41 C22 42 18 46 13 44 C8 42 9 35 12 29 C13 26 13 23 12 20 C10 16 8 9 13 5Z",
    art: (
      <>
        <path d="M13 5 C18 1 22 5 25 6 C28 5 33 1 37 5 C42 9 39 16 37 20 C36 23 36 26 38 29 C41 35 41 42 36 44 C31 46 28 42 25 41 C22 42 18 46 13 44 C8 42 9 35 12 29 C13 26 13 23 12 20 C10 16 8 9 13 5Z" fill="#F6E3BE" {...line} />
        <path d="M19 17 C22 13 28 13 31 17 C33 23 33 27 31 33 C28 37 22 37 19 33 C17 27 17 23 19 17Z" fill="#D8B27C" stroke="#A97C43" strokeWidth="1.800" />
        <path d="M14 10 C15.500 8.500 17 8 18.500 8.500" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" fill="none" />
      </>
    ),
  },
};

/** A drawing for every chapter of the help page, cut out like a sticker */
export default function Sticker({ of, size, className = "" }: { of: keyof typeof STICKERS; size: number; className?: string }) {
  const { edge, art } = STICKERS[of];
  return (
    <svg viewBox="-4 -4 56 56" width={size} height={size} className={`flex-shrink-0 overflow-visible drop-shadow-[0_2px_2px_rgba(0,0,0,.3)] ${className}`} aria-hidden="true">
      <path d={edge} fill="#fff" stroke="#fff" strokeWidth="7.500" strokeLinejoin="round" />
      {art}
    </svg>
  );
}
