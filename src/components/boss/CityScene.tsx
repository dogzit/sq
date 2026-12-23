"use client";

import { useRef, useSyncExternalStore } from "react";
import { useInView } from "framer-motion";
import type { Sky } from "@/lib/weather";

type Phase = "dawn" | "day" | "dusk" | "night";

const PALETTE: Record<Phase, { sky: string[]; far: string; mid: string; near: string; window: string }> = {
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
const everyMinute = (notify: () => void) => {
  const t = setInterval(notify, 60_000);
  return () => clearInterval(t);
};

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

/** Ulaanbaatar behind the boss: Bogd Khan mountain, towers, the sail-shaped hotel and gers. */
export default function CityScene({
  sky,
  className = "",
  children,
}: {
  sky?: Sky | null;
  className?: string;
  children?: React.ReactNode;
}) {
  const phase = useSyncExternalStore(everyMinute, phaseNow, () => "night" as Phase);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const c = PALETTE[phase];
  const dark = phase === "night" || phase === "dusk";
  const falling = sky === "snow" || sky === "rain";

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden isolate text-white ${visible ? "" : "scene-paused"} ${className}`}
      style={{ background: `linear-gradient(180deg, ${c.sky[0]} 0%, ${c.sky[1]} 52%, ${c.sky[2]} 100%)` }}
    >
      <svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 -z-10 h-full w-full" aria-hidden="true">
        {dark && STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" className={i % 3 ? "" : "star"} opacity={0.75} />)}
        {phase === "night" ? (
          <g>
            <circle cx="330" cy="70" r="22" fill="#F4EFD8" />
            <circle cx="321" cy="64" r="20" fill={c.sky[0]} />
          </g>
        ) : (
          <circle cx="322" cy={phase === "day" ? 74 : 196} r="26" fill={phase === "day" ? "#FFF3B8" : "#FFD08A"} />
        )}
        {sky === "cloud" && (
          <g fill="#fff" opacity={dark ? 0.1 : 0.3} className="cloud">
            <ellipse cx="80" cy="90" rx="70" ry="16" />
            <ellipse cx="124" cy="78" rx="48" ry="18" />
            <ellipse cx="318" cy="132" rx="80" ry="15" />
          </g>
        )}
        {/* Mountains */}
        <path d="M0 300 L44 262 L86 284 L140 226 L186 262 L232 236 L290 274 L334 244 L400 288 V420 H0 Z" fill={c.far} />
        <path d="M120 246 L140 226 L160 242 L148 248 L138 240 Z M222 243 L232 236 L246 246 L234 250 Z" fill="#fff" opacity="0.55" />
        <path d="M0 330 Q70 300 150 322 T300 316 T400 328 V420 H0 Z" fill={c.mid} />
        {/* Towers */}
        <g fill={c.near}>
          {TOWERS.map(([x, h, w], i) => (
            <rect key={i} x={x} y={380 - h} width={w} height={h + 40} rx="2" />
          ))}
          {/* The sail-shaped tower */}
          <path d="M146 380 V292 Q182 300 192 380 Z" />
          <path d="M146 292 V280" stroke={c.near} strokeWidth="2.5" />
          {/* Gers */}
          <path d="M196 388 Q198 372 214 370 Q230 372 232 388 Z" />
          <path d="M20 392 Q22 377 37 375 Q52 377 54 392 Z" />
          <rect x="0" y="384" width="400" height="40" />
        </g>
        <g fill={c.window} opacity={phase === "day" ? 0.35 : 0.9}>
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
      </svg>

      {falling && (
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          {FLAKES.map((f, i) => (
            <span
              key={i}
              className={sky === "snow" ? "flake" : "flake drop"}
              style={
                {
                  left: `${f.left}%`,
                  width: sky === "snow" ? f.size : 1.5,
                  height: sky === "snow" ? f.size : 14,
                  animationDuration: `${sky === "snow" ? f.time : f.time / 8}s`,
                  animationDelay: `${f.wait}s`,
                  "--drift": `${f.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
