"use client";

import { useId, useRef, useSyncExternalStore } from "react";
import { useInView } from "framer-motion";
import Drawn from "@/components/holiday/Drawn";
import { FriendArt } from "@/components/holiday/Friend";
import { Hanging, LAMPS } from "@/components/holiday/HolidayString";
import Steppe from "@/components/help/Steppe";
import { everyMinute } from "@/lib/clock";
import { useHoliday } from "@/lib/holiday-dress";
import { FALLS } from "@/lib/holiday-shapes";
import type { HolidayId } from "@/lib/holidays";
import type { Sky } from "@/lib/weather";

export type Phase = "dawn" | "day" | "dusk" | "night";

export interface CityColors {
  far: string;
  mid: string;
  near: string;
  window: string;
}

const PALETTE: Record<Phase, { sky: string[] } & CityColors> = {
  dawn: { sky: ["#2A1E5C", "#8C3F86", "#FF9A7A"], far: "#5B3B7D", mid: "#35255A", near: "#17122B", window: "#FFD98A" },
  day: { sky: ["#1C4FB8", "#4C93DE", "#BFE3F2"], far: "#6C93C4", mid: "#3A5C95", near: "#17233F", window: "#D7F0FF" },
  dusk: { sky: ["#1B1450", "#7B2A7C", "#FF7B4F"], far: "#5C2C6E", mid: "#321B52", near: "#150F28", window: "#FFC46B" },
  night: { sky: ["#070713", "#151238", "#33235F"], far: "#241D4D", mid: "#171235", near: "#0B0A16", window: "#FFD37A" },
};

function phaseNow(): Phase {
  const hour = (new Date().getUTCHours() + 8) % 24;
  if (hour >= 6 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

/** From November to March */
const winterNow = () => (new Date(Date.now() + 288e5).getUTCMonth() + 2) % 12 < 5;

// Fixed spots, so the server and the browser draw the same picture
const spot = (i: number, k: number) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: Math.round(spot(i, 1) * 400),
  y: Math.round(spot(i, 2) * 190),
  r: Math.round((0.6 + spot(i, 3) * 1.1) * 10) / 10,
}));
const FLAKES = Array.from({ length: 34 }, (_, i) => ({
  left: Math.round(spot(i, 4) * 100),
  size: 2 + Math.round(spot(i, 5) * 4),
  time: 6 + Math.round(spot(i, 6) * 8),
  wait: -Math.round(spot(i, 7) * 14),
  drift: Math.round((spot(i, 8) - 0.5) * 60),
}));

const TOWERS = [
  [6, 58, 26], [34, 84, 20], [57, 46, 30], [90, 70, 18], [111, 104, 22], [214, 62, 26],
  [243, 92, 20], [266, 54, 30], [299, 78, 20], [322, 112, 22], [347, 60, 28], [378, 82, 24],
] as const;

/** The tree on the square, from the middle of December on */
const NewYearTree = ({ x = 338, className }: { x?: number; className?: string }) => (
  <g transform={`translate(${x} 388)`} className={className}>
    <ellipse rx="34" ry="5" fill="#fff" opacity="0.75" />
    <path d="M-5 0 V-14 H5 V0 Z" fill="#4A2B1B" />
    <path d="M0 -108 L17 -76 H9 L26 -47 H14 L34 -10 H-34 L-14 -47 H-26 L-9 -76 H-17 Z" fill="#13784E" stroke="#06301F" strokeWidth="2" strokeLinejoin="round" />
    <path d="M0 -108 L17 -76 H9 L26 -47 H14 L34 -10 H6 Z" fill="#0C5638" />
    <g fill="none" stroke="#FFE9A8" strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
      <path d="M-11 -84 Q0 -76 13 -82 M-18 -56 Q0 -45 21 -55 M-26 -22 Q0 -9 29 -21" />
    </g>
    {[[-7, -90], [6, -79], [-13, -66], [3, -62], [15, -57], [-19, -40], [-4, -36], [11, -38], [-24, -17], [-9, -14], [8, -14], [24, -17]].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2.7" fill={LAMPS[i % LAMPS.length]} className={i % 2 ? "star" : ""} />
    ))}
    <path transform="translate(0 -110)" d="M0 -11 L3.200 -3.600 L11 -3.200 L5 2 L7 10 L0 5.600 L-7 10 L-5 2 L-11 -3.200 L-3.200 -3.600 Z" fill="#FFD23D" stroke="#7A4B00" strokeWidth="1.4" strokeLinejoin="round" />
  </g>
);

/** On other holidays the friend of the day stands there */
const OnTheSquare = ({ id, x = 338, className }: { id: HolidayId; x?: number; className?: string }) =>
  id === "newyear" ? <NewYearTree x={x} className={className} /> : (
    <g transform={`translate(${x} 390) scale(.68) translate(-60 -126)`} className={className}><FriendArt id={id} /></g>
  );

/** Mountains, towers, the sail-shaped hotel and gers. Also stands on the cards that people share. */
export function Skyline({ colors: c, glow = 0.9, holiday, tree, peaks = true, className }: { colors: CityColors; glow?: number; holiday?: HolidayId | null; tree?: "aside" | "phone"; peaks?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="-600 0 1600 420" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <g id={`city-${id}`}>
          {/* Mountains */}
          <path d="M0 288 L44 262 L86 284 L140 226 L186 262 L232 236 L290 274 L334 244 L400 288 V420 H0 Z" fill={c.far} />
          {peaks && <path d="M120 246 L140 226 L160 242 L148 248 L138 240 Z M222 243 L232 236 L246 246 L234 250 Z" fill="#fff" opacity="0.55" />}
          <path d="M0 328 Q70 300 150 322 T300 316 T400 328 V420 H0 Z" fill={c.mid} />
          {/* Towers */}
          <g fill={c.near}>
            {TOWERS.map(([x, h, w], i) => (
              <rect key={i} x={x} y={380 - h} width={w} height={h + 40} rx="2" />
            ))}
            {/* The sail-shaped tower */}
            <path d="M146 384 V292 Q182 300 192 384 Z" />
            <path d="M146 292 V280" stroke={c.near} strokeWidth="2.5" />
            {/* Gers */}
            <path d="M196 388 Q198 372 214 370 Q230 372 232 388 Z" />
            <path d="M20 392 Q22 377 37 375 Q52 377 54 392 Z" />
            <rect x="0" y="384" width="400" height="40" />
          </g>
          <g fill={c.window} opacity={glow}>
            {TOWERS.flatMap(([x, h, w], i) =>
              Array.from({ length: Math.floor(h / 13) * 3 }, (_, k) => {
                if (spot(i * 31 + k, 9) < 0.5) return null;
                const col = k % 3;
                const row = Math.floor(k / 3);
                return <rect key={`${i}-${k}`} x={x + 4 + col * ((w - 8) / 3)} y={386 - h + row * 13} width="3" height="4.5" rx="0.6" />;
              }),
            )}
            <circle cx="214" cy="382" r="2.4" />
            <circle cx="37" cy="386" r="2.2" />
          </g>
        </g>
      </defs>
      {/* Every other copy is mirrored, so the hills meet */}
      <use href={`#city-${id}`} />
      <use href={`#city-${id}`} transform="translate(800 0) scale(-1 1)" />
      <use href={`#city-${id}`} transform="scale(-1 1)" />
      <use href={`#city-${id}`} transform="translate(800 0)" />
      <use href={`#city-${id}`} transform="translate(-800 0)" />
      {holiday && <OnTheSquare id={holiday} className={tree && "lg:hidden"} />}
      {holiday && tree === "aside" && <OnTheSquare id={holiday} x={470} className="max-lg:hidden" />}
    </svg>
  );
}

/** Ulaanbaatar behind the boss: Bogd Khan mountain, towers, the sail-shaped hotel and gers. */
export default function CityScene({
  sky,
  className = "",
  moon = true,
  tree = true,
  wordsLeft = false,
  peaks = true,
  land = "city",
  at,
  children,
}: {
  /** The weather, or "season" where it is only decoration: snow in winter, and on a holiday whatever falls then */
  sky?: Sky | "season" | null;
  className?: string;
  /** The moon, or the sun by day. "low" where up to four lines of words stand at the top left of a phone: it hangs under them then. */
  moon?: boolean | "low";
  /** Leave the New Year tree out where something else stands at the bottom, or only on a wide screen. On other holidays the friend of the day stands there, but only with `true`: it is too small to look over things like the "tall" tree does. */
  tree?: boolean | "phone" | "tall";
  /** On a wide screen the words stand at the left, over the windows of the city: it gets darker there */
  wordsLeft?: boolean;
  /** Snow on the mountains. Without it white words can stand on them. */
  peaks?: boolean;
  /** What lies under the sky */
  land?: "city" | "steppe";
  /** The time of day, where the picture tells of another one than now */
  at?: Phase;
  children?: React.ReactNode;
}) {
  const now = useSyncExternalStore(everyMinute, phaseNow, () => "night" as Phase);
  const phase = at ?? now;
  const holiday = useHoliday()?.id;
  const winter = useSyncExternalStore(everyMinute, winterNow, () => true);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const c = PALETTE[phase];
  const dark = phase === "night" || phase === "dusk";
  const low = moon === "low" ? "max-lg:translate-y-14" : "";
  // Where the weather is not known, it snows over New Year
  const snow = sky === "snow" || (sky === "season" && winter && !holiday) || (holiday === "newyear" && (!sky || sky === "season"));
  const falling = snow || sky === "rain";
  const things = holiday && holiday !== "newyear" && !falling ? FALLS[holiday] : null;

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden isolate text-white ${visible ? "" : "scene-paused"} ${className}`}
      style={{ background: `linear-gradient(180deg, ${c.sky[0]} 0%, ${c.sky[1]} 52%, ${c.sky[2]} 100%)` }}
    >
      {/* Sky and city are separate layers, so a tall page keeps the roofs at the bottom. Both repeat to the sides on wide screens. */}
      <svg viewBox="-600 0 1600 340" preserveAspectRatio="xMidYMin slice" className="absolute inset-x-0 top-0 -z-10 h-[340px] w-full" aria-hidden="true">
        {dark &&
          [-800, -400, 0, 400, 800].map((dx) => (
            <g key={dx} transform={`translate(${dx} 0)`}>
              {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y * 1.6} r={s.r} fill="#fff" className={i % 3 || dx ? "" : "star"} opacity={0.75} />)}
            </g>
          ))}
        {!moon ? null : phase === "night" ? (
          <path d="M66 150 A22 22 0 1 0 85 183 A18 18 0 1 1 66 150 Z" fill="#F4EFD8" className={`${low} ${wordsLeft ? "lg:hidden" : ""}`} />
        ) : (
          <circle cx="66" cy={phase === "day" ? 168 : 214} r="26" fill={phase === "day" ? "#FFF3B8" : "#FFD08A"} className={`${phase === "day" ? low : ""} ${wordsLeft ? "lg:hidden" : ""}`} />
        )}
        {sky === "cloud" && (
          <g fill="#fff" opacity={dark ? 0.1 : 0.3} className="cloud">
            <ellipse cx="80" cy="90" rx="70" ry="16" />
            <ellipse cx="124" cy="78" rx="48" ry="18" />
            <ellipse cx="318" cy="132" rx="80" ry="15" />
          </g>
        )}
        {holiday && <Hanging id={holiday} wire="#0B0A16" />}
      </svg>
      {land === "steppe" ? <Steppe colors={c} phase={phase} winter={winter} className="absolute inset-x-0 bottom-0 -z-10 h-[420px] w-full" /> : <Skyline colors={c} peaks={peaks} glow={phase === "day" ? 0.35 : 0.9} holiday={tree === true || (tree && holiday === "newyear") ? holiday : null} tree={tree === "phone" ? "phone" : wordsLeft ? "aside" : undefined} className="absolute inset-x-0 bottom-0 -z-10 h-[420px] w-full" />}

      {falling && (
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          {FLAKES.map((f, i) => (
            <span
              key={i}
              className={snow ? "flake" : "flake drop"}
              style={
                {
                  left: `${f.left}%`,
                  width: snow ? f.size : 1.5,
                  height: snow ? f.size : 14,
                  animationDuration: `${snow ? f.time : f.time / 8}s`,
                  animationDelay: `${f.wait}s`,
                  "--drift": `${f.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {things && (
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          {FLAKES.slice(0, 15).map((f, i) => {
            const { shape, way, size = 1 } = things[i % things.length];
            return (
              <svg
                key={i}
                viewBox="-13 -13 26 26"
                className="flake !rounded-none !bg-transparent"
                style={{ left: `${f.left}%`, width: (13 + f.size * 2) * size, animationDuration: `${f.time * 1.5}s`, animationDelay: `${f.wait * 1.5}s`, animationDirection: way === "rise" ? "reverse" : undefined, "--drift": `${f.drift * (way === "glide" || way === "fly" ? 5 : 1)}px` } as React.CSSProperties}
              >
                <g transform={`rotate(${f.drift})`}><Drawn shape={shape} /></g>
              </svg>
            );
          })}
        </div>
      )}
      {wordsLeft && <div className="absolute inset-y-0 left-0 -z-10 hidden w-3/4 bg-gradient-to-r from-[#0B0A16]/90 via-[#0B0A16]/65 to-transparent lg:block" aria-hidden="true" />}
      {children}
    </div>
  );
}
