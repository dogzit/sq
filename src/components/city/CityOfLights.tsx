import { useId, type ReactNode } from "react";
import { CITY_GOAL, CITY_SIZE, CITY_STEPS, CITY_WINDOWS, TOWERS, WINDOW, type LandmarkId, type Tower } from "@/lib/city-rules";

const { width: W, height: H, ground: GROUND, windowsEnd: END } = CITY_SIZE;
const DARK = "#1B1636";
const EDGE = "#352C63";
const LIT = ["#FFD37A", "#FFE7AE", "#FFBE5C"];
/** The windows of the person who looks at the picture */
export const MINE = "#C8FF3D";

const pane = ({ x, y }: { x: number; y: number }, grow = 0) =>
  `M${x - grow} ${y - grow}h${WINDOW.width + 2 * grow}v${WINDOW.height + 2 * grow}h-${WINDOW.width + 2 * grow}z`;

const topOf = (t: Tower) => END - t.rows.length * WINDOW.stepY - 2.6;
const widthOf = (t: Tower) => Math.round((t.cols * WINDOW.stepX + 1.8) * 10) / 10;

/** Outline of a building down to the ground, with what stands on its roof */
function wall(t: Tower): string {
  const [x, y, w] = [t.x, topOf(t), widthOf(t)];
  if (t.roof === "sail") {
    // The curved edge follows the rows, which get longer from the top down
    const edge = t.rows.map((n, i) => `L${x + n * WINDOW.stepX + 2.4} ${END - (t.rows.length - i - 0.5) * WINDOW.stepY}`).join(" ");
    return `M${x} ${GROUND} V${y - 9} Q${x + 3} ${y - 5} ${x + 5.4} ${y + 1} ${edge} L${x + w + 1} ${GROUND} Z`;
  }
  const roof =
    t.roof === "step" ? `M${x + w * 0.25} ${y + 1} V${y - 4} H${x + w * 0.75} V${y + 1} Z`
    : t.roof === "tank" ? `M${x + 3} ${y + 1} V${y - 3.4} H${x + 9} V${y + 1} Z`
    : t.roof === "mast" ? `M${x + w / 2 - 2.5} ${y + 1} V${y - 3} H${x + w / 2 - 0.5} V${y - 15} H${x + w / 2 + 0.5} V${y - 3} H${x + w / 2 + 2.5} V${y + 1} Z`
    : "";
  return `M${x} ${GROUND} V${y} H${x + w} V${GROUND} Z ${roof}`;
}

/** Light around something, soft at its edge */
function Glow({ x = 0, y = 0, rx, ry = rx, color, opacity }: { x?: number; y?: number; rx: number; ry?: number; color: string; opacity: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <>
      <radialGradient id={id}>
        <stop offset="0" stopColor={color} stopOpacity={opacity} />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${id})`} />
    </>
  );
}

const Ger = ({ x, y, s = 1, lit }: { x: number; y: number; s?: number; lit: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {lit && <path d="M4 -17 q-3 -4 0 -7 t1 -7" fill="none" stroke="#CFC6EE" strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />}
    <path d="M3 -11 V-17 H5.200 V-10 Z" fill={lit ? "#8A5A3B" : DARK} />
    <path d="M-11 -7 C-9 -12 -5 -13.500 -2.500 -14 H2.500 C5 -13.500 9 -12 11 -7 Z" fill={lit ? "#FFF3DC" : DARK} stroke={lit ? "#C9A36A" : EDGE} strokeWidth="0.7" />
    <path d="M-10 0 V-7 H10 V0 Z" fill={lit ? "#FFDFA6" : DARK} stroke={lit ? "#C9A36A" : EDGE} strokeWidth="0.7" />
    <path d="M-10 -4.800 H10 M-10 -2.400 H10" stroke={lit ? "#D98A3A" : EDGE} strokeWidth="0.7" />
    <path d="M-2.500 -14 A2.500 1.300 0 0 1 2.500 -14 Z" fill={lit ? "#FF8A3D" : EDGE} />
    <path d="M-2.300 0 V-6 H2.300 V0 Z" fill={lit ? "#F2602E" : EDGE} />
    {lit && <path d="M0 0 V-6 M-1.200 -3 h0.010 M1.200 -3 h0.010" stroke="#FFE9A8" strokeWidth="0.7" strokeLinecap="round" />}
  </g>
);

/** Each landmark stands on 0 0 and is about 60 wide, so it also fills a tile of its own. */
const LANDMARKS: Record<LandmarkId, (lit: boolean) => ReactNode> = {
  gers: (lit) => (
    <>
      {lit && <Glow y={-8} rx={46} ry={26} color="#FFB347" opacity={0.6} />}
      <path d="M-34 0 L-29 -9 M-25 0 V-7 M-20 0 V-7 M20 0 V-7 M25 0 V-7" stroke={lit ? "#7A5A78" : EDGE} strokeWidth="1.300" strokeLinecap="round" />
      <Ger x={-13} y={-7} s={0.85} lit={lit} />
      <Ger x={15} y={-6} s={0.95} lit={lit} />
      <Ger x={0} y={0} s={1.25} lit={lit} />
    </>
  ),
  tower: (lit) => (
    <>
      {lit && <Glow y={-88} rx={44} ry={40} color="#FF3D8B" opacity={0.5} />}
      {lit && (
        <g fill="none" stroke="#FF9AC6" strokeLinecap="round" strokeWidth="1.500">
          <path d="M-7 -112 a8.500 8.500 0 0 0 0 12 M7 -112 a8.500 8.500 0 0 1 0 12" opacity="0.9" />
          <path d="M-12 -117 a15.500 15.500 0 0 0 0 22 M12 -117 a15.500 15.500 0 0 1 0 22" opacity="0.55" className="star" />
          <path d="M-17 -122 a22.500 22.500 0 0 0 0 32 M17 -122 a22.500 22.500 0 0 1 0 32" opacity="0.25" />
        </g>
      )}
      <path d="M-8 0 L-2 -66 H2 L8 0 M-7 -11 H7 M-6 -22 H6 M-5 -33 H5 M-4 -44 H4 M-3 -55 H3 M-7 -11 L6 -22 M7 -11 L-6 -22 M-6 -22 L5 -33 M6 -22 L-5 -33 M-5 -33 L4 -44 M5 -33 L-4 -44" fill="none" stroke={lit ? "#B79CFF" : EDGE} strokeWidth="1.200" strokeLinejoin="round" />
      <path d="M-1 -66 V-104 H1 V-66 Z" fill={lit ? "#F1EFF9" : EDGE} />
      {lit && <path d="M-1 -72 h2 v5 h-2z M-1 -82 h2 v5 h-2z M-1 -92 h2 v5 h-2z M-1 -102 h2 v5 h-2z" fill="#FF3D5E" />}
      <path d="M-6.500 -66 L-5 -61 H5 L6.500 -66 L5 -71 H-5 Z M-4 -80 L-3 -77 H3 L4 -80 L3 -83 H-3 Z" fill={lit ? "#FF7AB2" : DARK} stroke={lit ? "#FFD3E6" : EDGE} strokeWidth="0.8" strokeLinejoin="round" />
      <circle cy="-106" r="2.200" fill={lit ? "#FF3D5E" : EDGE} className={lit ? "star" : undefined} />
    </>
  ),
  square: (lit) => (
    <>
      {lit && <Glow y={-14} rx={74} ry={36} color="#5BA8FF" opacity={0.7} />}
      <path d="M-46 0 V-17 H46 V0 Z" fill={lit ? "#E9E4FA" : DARK} stroke={lit ? "#8E84C2" : EDGE} strokeWidth="0.8" />
      <path d="M-46 -17 L-43 -20.500 H43 L46 -17 Z" fill={lit ? "#5BA8FF" : EDGE} />
      <path d="M-41 0 V-14 M-36 0 V-14 M-31 0 V-14 M-26 0 V-14 M-21 0 V-14 M21 0 V-14 M26 0 V-14 M31 0 V-14 M36 0 V-14 M41 0 V-14" stroke={lit ? "#FFC83D" : EDGE} strokeWidth="1.900" />
      <path d="M-15 0 V-24 H15 V0 Z" fill={lit ? "#2F6FE0" : DARK} stroke={lit ? "#CFE4FF" : EDGE} strokeWidth="0.8" />
      <path d="M-15 -24 Q0 -32 15 -24 Z" fill={lit ? "#CFE4FF" : EDGE} />
      {/* The great khan on his seat */}
      <path d="M-7 0 V-4 H-5.500 V-11 C-5.500 -13 -3.500 -13.500 -2.500 -14 A2.800 2.800 0 1 1 2.500 -14 C3.500 -13.500 5.500 -13 5.500 -11 V-4 H7 V0 Z" fill={lit ? "#FFD37A" : EDGE} />
      <path d="M0 -29 V-38" stroke={lit ? "#CFE4FF" : EDGE} strokeWidth="1" />
      <path d="M0.500 -38 L9 -36 L0.500 -33 Z" fill={lit ? "#FF3D5E" : EDGE} />
    </>
  ),
  zaisan: (lit) => (
    <>
      <path d="M-34 0 C-20 -6 -14 -22 0 -24 C13 -22 20 -6 34 0 Z" fill={lit ? "#2C5E4B" : "#231C48"} />
      {lit && <path d="M-25 -3 L-17 -9 L-12 -14 L-7 -20 M25 -3 L17 -9 L12 -14 L7 -20" fill="none" stroke="#FFE7AE" strokeWidth="1.500" strokeLinecap="round" strokeDasharray="0.1 3" />}
      {lit && <Glow y={-38} rx={34} color="#FFC83D" opacity={0.65} />}
      <path d="M-9 -24 V-36 M9 -24 V-36 M-3 -24 V-31 M3 -24 V-31" stroke={lit ? "#E9E4FA" : EDGE} strokeWidth="2" />
      <ellipse cy="-37" rx="13" ry="4.600" fill="none" stroke={lit ? "#FFC83D" : EDGE} strokeWidth="3.600" />
      <path d="M-1.500 -24 V-56 L0 -60 L1.500 -56 V-24 Z" fill={lit ? "#F1EFF9" : EDGE} />
      <path d="M0 -67 C4 -62 3 -58 0 -58 C-3 -58 -4 -62 0 -67 Z" fill={lit ? "#FF8A3D" : EDGE} className={lit ? "star" : undefined} />
    </>
  ),
};

/** One landmark for itself, dark or lit */
export function Landmark({ id, lit, className = "" }: { id: LandmarkId; lit: boolean; className?: string }) {
  return (
    <svg viewBox={id === "tower" ? "-60 -126 120 128" : id === "square" ? "-52 -62 104 64" : id === "gers" ? "-38 -46 76 48" : "-38 -72 76 74"} className={`overflow-visible ${className}`} aria-hidden="true">
      {LANDMARKS[id](lit)}
    </svg>
  );
}

/** Where the landmarks stand in the city, and how big */
const PLACES: Record<LandmarkId, string> = {
  zaisan: "translate(370 134) scale(1.05 0.92)",
  tower: "translate(89.200 200) scale(1.16)",
  square: `translate(214 ${GROUND + 5})`,
  gers: `translate(34 ${GROUND + 3})`,
};

/** Fireworks over the finished city */
const BURSTS = [[28, 64, "#FF3D8B"], [137, 61, "#3DD9FF"], [217, 70, "#C8FF3D"], [334, 62, "#FFC83D"]] as const;

/**
 * Ulaanbaatar at night with 1,000 windows. As many are lit as there are good deeds.
 * `mine`: the numbers (from 0) of the windows of the person who looks at it.
 */
export default function CityOfLights({ total, mine = [], label, className = "" }: { total: number; mine?: number[]; label: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const full = total >= CITY_GOAL;
  // The finished city is drawn with a pattern, not with a thousand shapes
  const lit = full ? [] : CITY_WINDOWS.slice(0, total);
  const own = mine.filter((n) => n < Math.min(total, CITY_GOAL)).map((n) => CITY_WINDOWS[n]);
  const others = own.length > 0 ? lit.filter((w) => !own.includes(w)) : lit;
  const has = (step: LandmarkId) => total >= CITY_STEPS.find((s) => s.id === step)!.at;
  const landmark = (step: LandmarkId) => <g transform={PLACES[step]}>{LANDMARKS[step](has(step))}</g>;
  const glow = Math.min(1, total / CITY_GOAL);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role="img" aria-label={label} className={className}>
      <defs>
        <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#080716" />
          <stop offset="0.550" stopColor="#1A1442" />
          <stop offset="0.900" stopColor="#3B2769" />
        </linearGradient>
        <linearGradient id={`warm-${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#FF9A4F" />
          <stop offset="1" stopColor="#FF9A4F" stopOpacity="0" />
        </linearGradient>
        <pattern id={`dark-${id}`} width={WINDOW.stepX} height={WINDOW.stepY} patternUnits="userSpaceOnUse">
          <rect width={WINDOW.width} height={WINDOW.height} fill={full ? LIT[0] : "#2E2857"} />
        </pattern>
        <g id={`panes-${id}`}>
          {LIT.map((color, k) => <path key={color} d={others.filter((_, i) => i % 7 === k || (k === 0 && i % 7 > 2)).map((w) => pane(w)).join("")} fill={color} />)}
        </g>
        <g id={`own-${id}`}><path d={own.map((w) => pane(w, 0.3)).join("")} fill={MINE} /></g>
      </defs>

      <rect width={W} height={H} fill={`url(#sky-${id})`} />
      {/* The upper part stays empty: pages write their number there, and a star next to a word looks like a dot */}
      <g fill="#fff">
        {[[18, 52], [38, 84], [57, 61], [74, 47], [109, 66], [131, 88], [143, 53], [186, 62], [203, 46], [214, 84], [262, 57], [279, 92], [292, 48], [328, 63], [347, 88], [362, 49], [386, 60], [6, 74], [122, 45], [236, 72]].map(([x, y], i) => (
          <circle key={x} cx={x} cy={y} r={i % 3 ? 0.6 : 1} opacity={0.8 - glow * 0.3} className={i % 4 === 0 ? "star" : undefined} />
        ))}
      </g>
      <path d="M0 150 L42 118 L74 138 L118 96 L152 128 L196 104 L240 134 L292 100 L338 132 L372 112 L400 130 V226 H0 Z" fill="#241C4D" />
      <path d="M106 108 L118 96 L130 108 L123 111 L117 105 Z M283 107 L292 100 L303 109 L294 111 Z M187 110 L196 104 L206 111 L197 113 Z" fill="#fff" opacity="0.4" />
      {glow > 0 && <rect y="60" width={W} height={GROUND - 60} fill={`url(#warm-${id})`} opacity={0.12 + 0.38 * glow} />}
      {landmark("zaisan")}
      {/* Houses further back close the gaps between the buildings */}
      <path d={`M0 ${GROUND} V150 H16 V158 H40 V146 H60 V154 H78 V162 H102 V150 H124 V142 H146 V152 H170 V140 H196 V156 H232 V144 H262 V150 H288 V141 H312 V153 H338 V147 H356 V158 H378 V150 H400 V${GROUND} Z`} fill="#1C1739" />
      {landmark("tower")}

      {TOWERS.map((t, i) => (
        <g key={t.x}>
          <path d={wall(t)} fill={i % 2 ? "#141027" : "#100D20"} />
          <g transform={`translate(${t.x + 1.6} ${END - t.rows.length * WINDOW.stepY})`}>
            {t.roof === "sail" ? (
              t.rows.map((n, r) => <rect key={r} y={r * WINDOW.stepY} width={n * WINDOW.stepX - 0.1} height={WINDOW.height} fill={`url(#dark-${id})`} />)
            ) : (
              <rect width={t.cols * WINDOW.stepX - 0.1} height={t.rows.length * WINDOW.stepY - 0.1} fill={`url(#dark-${id})`} />
            )}
          </g>
        </g>
      ))}

      <path d={lit.map((w) => pane(w, 1.3)).join("")} fill="#FFB84D" opacity="0.2" />
      <use href={`#panes-${id}`} />
      {own.length > 0 && (
        <>
          <path d={own.map((w) => pane(w, 2.6)).join("")} fill={MINE} opacity="0.3" className="star" />
          <use href={`#own-${id}`} />
        </>
      )}

      {/* The hill of the gers, the square and the river Tuul with the lights of the city in it */}
      <path d={`M0 180 C20 178 48 184 74 ${GROUND + 2} H0 Z`} fill="#17122E" />
      <rect y={GROUND} width={W} height={H - GROUND} fill="#0C0A19" />
      <rect y={GROUND + 9} width={W} height={H - GROUND - 9} fill="#1B1740" />
      <g transform={`translate(0 ${GROUND + 9 + END * 0.16}) scale(1 -0.16)`} opacity="0.35">
        <use href={`#panes-${id}`} />
        <use href={`#own-${id}`} />
      </g>
      <path d={`M20 ${GROUND + 14} h36 M96 ${GROUND + 18} h22 M176 ${GROUND + 13} h48 M262 ${GROUND + 19} h30 M330 ${GROUND + 14} h40`} stroke="#fff" strokeWidth="0.7" strokeLinecap="round" opacity="0.18" />
      {landmark("square")}
      {landmark("gers")}

      {full &&
        BURSTS.map(([x, y, color], b) => (
          <g key={x} transform={`translate(${x} ${y})`} className="star" style={{ animationDelay: `${b * 0.5}s` }}>
            {Array.from({ length: 14 }, (_, i) => (
              <path key={i} d={i % 2 ? "M0 -4 V-10 M0 -13.500 V-13.600" : "M0 -6 V-15 M0 -19 V-19.100"} transform={`rotate(${(i * 360) / 14})`} stroke={i % 2 ? "#fff" : color} strokeWidth={i % 2 ? 1 : 1.6} strokeLinecap="round" />
            ))}
          </g>
        ))}
    </svg>
  );
}
