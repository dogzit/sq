import { useSyncExternalStore } from "react";
import styles from "./salyut.module.css";

const INK = "#4A3328";
const EDGE = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const CASE = "M88 70 Q120 66 153 70 Q187 73 190 106 Q194 168 189 230 Q186 262 154 265 Q120 269 86 265 Q54 262 51 230 Q46 168 50 106 Q53 73 88 70 Z";
const SCREEN = "M90 85 Q120 82 151 85 Q173 87 175 109 Q178 168 174 226 Q172 248 150 250 Q120 253 90 250 Q68 248 66 226 Q62 168 65 109 Q67 87 90 85 Z";

/** A phone shows the time, the one in Ulaanbaatar. The server draws midnight, and the browser puts it right. */
const everySecond = (notify: () => void) => {
  const t = setInterval(notify, 1000);
  return () => clearInterval(t);
};
const useClock = () => useSyncExternalStore(everySecond, () => new Date(Date.now() + 288e5).toISOString().slice(11, 16), () => "00:00");

/** Rays of the sparkler: every second one is lit while the others rest */
const ray = (i: number, from: number, to: number) => {
  const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.09;
  const at = (r: number) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  return `M${at(from)} L${at(to)}`;
};
const RAYS = Array.from({ length: 14 }, (_, i) => ray(i, i % 2 ? 9 : 11, [27, 20, 32, 23][i % 4]));

/** A sleeve with a mitten at the end. The arm is drawn twice, so that it gets an outline. */
const Arm = ({ d, x, y, turn }: { d: string; x: number; y: number; turn: number }) => (
  <>
    <path d={d} fill="none" {...EDGE} strokeWidth="19" />
    <path d={d} fill="none" stroke="#F08A9B" strokeWidth="10" strokeLinecap="round" />
    <g transform={`translate(${x} ${y}) rotate(${turn})`} {...EDGE} strokeWidth="4.500">
      <path d="M-11 2 Q-15 -17 -3 -23 Q9 -27 13 -14 Q22 -18 24 -9 Q24 0 13 5 Z" fill="url(#cp-red)" />
      <path d="M-13 1 Q0 -4 14 2 Q18 5 15 11 Q12 14 8 13 Q-2 10 -10 12 Q-16 12 -16 7 Q-16 2 -13 1 Z" fill="#FFF6EE" />
    </g>
  </>
);

/** A felt boot of the steppe, its toe turned up. It looks to the right. */
const Boot = ({ flip }: { flip?: boolean }) => (
  <g transform={flip ? "translate(240 0) scale(-1 1)" : undefined} {...EDGE} strokeWidth="4.500">
    <path d="M129 262 H155 L156 288 Q166 291 174 288 Q181 284 184 275 Q194 288 187 301 Q181 311 166 311 H132 Q126 311 126 304 Z" fill="url(#cp-boot)" />
    <path d="M127 304 Q150 307 187 301 Q181 311 166 311 H132 Q126 311 127 304 Z" fill="#FFF6EE" strokeWidth="3.500" />
    <path d="M140 291 q6 -9 12 0" fill="none" stroke="#F6D36B" strokeWidth="3.500" />
  </g>
);

/**
 * The same phone before you blink: drawn by the hand that drew the little ones of salyut.space. It knows what
 * time it is, and it holds a sparkler. It has the size and the place of the boss, who stands here after.
 */
export default function CrayonPhone({ asleep, className }: { asleep: boolean; className?: string }) {
  const time = useClock();
  return (
    <svg viewBox="0 0 240 330" className={className} style={{ overflow: "visible" }} aria-hidden="true">
      <defs>
        <linearGradient id="cp-case" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#FFCBD2" />
          <stop offset="0.5" stopColor="#F497A6" />
          <stop offset="1" stopColor="#E26E85" />
        </linearGradient>
        <radialGradient id="cp-screen" cx="40%" cy="30%" r="85%">
          <stop offset="0" stopColor={asleep ? "#55609F" : "#FFFDF5"} />
          <stop offset="1" stopColor={asleep ? "#262D5C" : "#FFE3B5"} />
        </radialGradient>
        <linearGradient id="cp-red" x1="0.2" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#F27A5E" />
          <stop offset="1" stopColor="#C9432D" />
        </linearGradient>
        <linearGradient id="cp-boot" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#5F9A7E" />
          <stop offset="1" stopColor="#3A6652" />
        </linearGradient>
        <radialGradient id="cp-light">
          <stop offset="0" stopColor="#FFE3A0" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#FFD37A" stopOpacity="0.16" />
          <stop offset="1" stopColor="#FFD37A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* The light it gives on a dark hill, and the shadow it stands on */}
      {!asleep && <circle cx="120" cy="168" r="190" fill="url(#cp-light)" />}
      <ellipse cx="120" cy="311" rx="84" ry="11" fill="#141A3A" opacity="0.5" />

      <Boot flip />
      <Boot />

      <g className={asleep ? styles.sleeping : styles.lively}>
        {!asleep && (
          <g>
            <path d="M24 108 L8 46" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M24 108 L8 46" fill="none" stroke="#D9C7A6" strokeWidth="2.500" strokeLinecap="round" />
            <g transform="translate(6 38)">
              <circle r="44" fill="url(#cp-light)" />
              <g fill="none" strokeLinecap="round" strokeWidth="4">
                <g className={styles.spark}>{RAYS.map((d, i) => i % 2 === 0 && <path key={d} d={d} stroke={i % 4 ? "#FF9E5E" : "#F6D36B"} />)}</g>
                <g className={`${styles.spark} ${styles.other}`}>{RAYS.map((d, i) => i % 2 === 1 && <path key={d} d={d} stroke={i % 3 ? "#FFF1C2" : "#FF9EBD"} />)}</g>
              </g>
              <circle r="7" fill="#FFFBEA" />
            </g>
          </g>
        )}
        {asleep ? <Arm d="M56 178 Q30 192 30 216" x={29} y={224} turn={188} /> : <Arm d="M56 176 Q26 172 26 134" x={25} y={126} turn={-10} />}
        {asleep ? (
          <g transform="translate(240 0) scale(-1 1)"><Arm d="M56 178 Q30 192 30 216" x={29} y={224} turn={188} /></g>
        ) : (
          <g className={styles.wave}><Arm d="M184 184 Q214 184 220 156" x={221} y={149} turn={14} /></g>
        )}

        {/* The back is a little lower and to the right, which makes it thick */}
        <path d={CASE} transform="translate(6 5)" fill="#B94A63" {...EDGE} strokeWidth="6" />
        <path d="M49 122 q-6 1 -6 7 v14 q0 6 6 7 M48 160 q-5 1 -5 6 v8 q0 5 5 6" fill="#E26E85" {...EDGE} strokeWidth="4.500" />
        <path d={CASE} fill="url(#cp-case)" {...EDGE} strokeWidth="6" />
        {/* Strokes of the crayon, and the shine */}
        <path d="M58 214 l7 -8 M57 230 l11 -13 M62 243 l8 -9 M181 122 l-6 7 M183 137 l-7 8" stroke="#fff" strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round" />
        <path d="M58 150 V112 Q59 82 84 77" fill="none" stroke="#fff" strokeOpacity="0.65" strokeWidth="5" strokeLinecap="round" />

        <path d={SCREEN} fill="url(#cp-screen)" {...EDGE} strokeWidth="5" />
        {asleep ? (
          <g fill="#F6D36B">
            <path d="M156 104 a13 13 0 1 0 6 20 a10.500 10.500 0 0 1 -6 -20 Z" />
            <g className="star"><circle cx="84" cy="122" r="2.500" /><circle cx="130" cy="112" r="2" /></g>
            <circle cx="104" cy="108" r="1.800" /><circle cx="80" cy="150" r="1.800" />
          </g>
        ) : (
          <>
            <path d="M73 128 L104 90 L118 89 L73 145 Z" fill="#fff" opacity="0.55" />
            <text x="120" y="120" textAnchor="middle" fontSize="19" fontWeight="800" fontFamily="var(--font-hand), sans-serif" fill={INK} opacity="0.8">{time}</text>
          </>
        )}

        {/* The face is low and wide, like all of theirs */}
        {asleep ? (
          <g fill="none" stroke="#FFF6E6" strokeWidth="6" strokeLinecap="round">
            <path d="M83 168 q12 11 24 0 M133 168 q12 11 24 0" />
            <ellipse cx="120" cy="192" rx="5" ry="6" strokeWidth="5" />
          </g>
        ) : (
          <>
            <g className={styles.eyes}>
              <ellipse cx="94" cy="162" rx="13" ry="16" fill={INK} />
              <ellipse cx="146" cy="162" rx="13" ry="16" fill={INK} />
              <path d="M85 170 q9 9 18 0 M137 170 q9 9 18 0" fill="none" stroke="#A8705A" strokeWidth="3.500" strokeLinecap="round" />
              <g fill="#fff">
                <circle cx="98.500" cy="155.500" r="5.200" /><circle cx="150.500" cy="155.500" r="5.200" />
                <circle cx="89.500" cy="165.500" r="2.400" /><circle cx="141.500" cy="165.500" r="2.400" />
              </g>
            </g>
            <path d="M82 138 q9 -7 18 -3 M140 135 q9 -4 18 3" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <path d="M107 179 Q120 185 133 179 Q134 200 120 201 Q106 200 107 179 Z" fill="#7E2F3C" {...EDGE} strokeWidth="4.500" />
            <path d="M112 193 Q120 186 128 193 Q125 199 120 199 Q115 199 112 193 Z" fill="#FF8FA3" />
          </>
        )}
        <g fill="#FF8FB0" opacity={asleep ? 0.6 : 0.75}>
          <ellipse cx="80" cy="187" rx="12" ry="8" />
          <ellipse cx="160" cy="187" rx="12" ry="8" />
        </g>
        <path d="M75 189 l4 -5 M81 190 l4 -5 M155 189 l4 -5 M161 190 l4 -5" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.200" strokeLinecap="round" />

        {/* Its three apps: a heart, a firework, a star */}
        <g {...EDGE} strokeWidth="3.200" opacity={asleep ? 0.75 : 1}>
          <path d="M80 214 Q91 212 101 214 Q104 225 101 236 Q91 238 80 236 Q77 225 80 214 Z" fill="#FF9EAE" />
          <path d="M110 214 Q120 212 130 214 Q133 225 130 236 Q120 238 110 236 Q107 225 110 214 Z" fill="#7FC2E6" />
          <path d="M139 214 Q149 212 160 214 Q163 225 160 236 Q149 238 139 236 Q136 225 139 214 Z" fill="#C3DB6E" />
        </g>
        <path d="M90.500 232 l-6 -6 a3.600 3.600 0 0 1 6 -4.500 a3.600 3.600 0 0 1 6 4.500 Z" fill="#fff" />
        <path d="M120 217.500 v4 M120 228.500 v4 M112.500 225 h4 M123.500 225 h4 M114.700 219.700 l2.700 2.700 M122.600 227.600 l2.700 2.700 M125.300 219.700 l-2.700 2.700 M117.400 227.600 l-2.700 2.700" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" />
        <path d="M149.500 217 l2.400 5 5.400 .6 -4 3.700 1.100 5.400 -4.900 -2.700 -4.900 2.700 1.100 -5.400 -4 -3.700 5.400 -.6 Z" fill="#fff" />

        {/* The hat sits on one corner, because a straight one looks stiff. The corners of the phone stay free. */}
        <g transform={asleep ? "rotate(-17 104 74)" : "rotate(-11 104 74)"}>
          <path d="M64 66 C66 36 82 13 108 9 C136 5 164 18 175 46 C167 43 160 43 153 46 C151 38 147 33 141 30 C147 42 149 54 149 66 Z" fill="url(#cp-red)" {...EDGE} strokeWidth="5.500" />
          <path d="M141 30 C134 24 125 22 117 24" fill="none" {...EDGE} strokeWidth="4" />
          <path d="M77 50 C80 36 88 26 98 21" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="5" strokeLinecap="round" />
          <path d="M62 60 Q68 53 76 57 Q84 50 93 55 Q102 49 111 54 Q120 49 129 55 Q138 51 145 57 Q155 55 158 64 Q161 74 152 78 Q145 84 137 79 Q128 84 119 79 Q110 84 101 79 Q92 84 83 79 Q74 84 67 79 Q56 79 55 70 Q55 63 62 60 Z" fill="#FFF6EE" {...EDGE} strokeWidth="5" />
          <path d="M74 70 q5 4 10 1 M104 68 q5 4 10 1 M132 70 q5 4 10 1" fill="none" stroke="#D9C2B4" strokeWidth="3" strokeLinecap="round" />
          <path d="M168 47 Q170 40 177 41 Q184 37 189 43 Q196 46 193 53 Q195 61 188 63 Q183 69 176 65 Q168 65 168 58 Q163 52 168 47 Z" fill="#FFF6EE" {...EDGE} strokeWidth="4.500" />
        </g>
      </g>

      {asleep && (
        <g fill="#F6D36B" fontWeight="800" fontFamily="var(--font-hand), sans-serif" className="star">
          <text x="200" y="66" fontSize="32">z</text>
          <text x="220" y="36" fontSize="24">z</text>
        </g>
      )}
    </svg>
  );
}
