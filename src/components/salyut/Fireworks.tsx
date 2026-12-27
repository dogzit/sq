"use client";

import { motion } from "framer-motion";

const COLORS = ["#F2909C", "#BCD46A", "#86C5E4", "#F4A65A", "#B9A3EC"];
const RAYS = 12;

/** One crayon firework: short strokes that fly out of the middle, bend down and fade. */
function Burst({ x, y, unit = "%", size, color, delay, onDone }: { x: number; y: number; unit?: "%" | "px"; size: number; color: string; delay: number; onDone?: () => void }) {
  return (
    <svg viewBox="-60 -60 120 130" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}${unit}`, top: `${y}${unit}`, width: size }}>
      {Array.from({ length: RAYS }, (_, i) => {
        const angle = (i / RAYS) * Math.PI * 2 + (i % 2 ? 0.08 : -0.05);
        const far = i % 2 ? 42 : 54;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const at = (r: number, fall = 0) => `${(cos * r).toFixed(1)} ${(sin * r + fall).toFixed(1)}`;
        return (
          <motion.path
            key={i}
            d={`M${at(12)} Q${at(far * 0.7, -2)} ${at(far, 7)}`}
            fill="none"
            stroke={i % 3 ? color : "#F6D36B"}
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: 0, pathOffset: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.7, 0.25], pathOffset: [0, 0.25, 0.75], opacity: [0, 1, 0] }}
            transition={{ duration: 1.5, delay, times: [0, 0.4, 1], ease: "easeOut" }}
            onAnimationComplete={i ? undefined : onDone}
          />
        );
      })}
      <motion.circle r="9" fill="#FFF6D8" initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.4, 0], opacity: [0, 1, 0] }} transition={{ duration: 0.7, delay }} />
    </svg>
  );
}

const PLACES = [[24, 26, 190], [76, 20, 210], [50, 44, 160], [16, 58, 140], [84, 56, 150]] as const;

/** Five of them, one after the other. A new `key` fires them again. */
export default function Fireworks() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {PLACES.map(([x, y, size], i) => <Burst key={i} x={x} y={y} size={size} color={COLORS[i]} delay={0.15 + i * 0.32} />)}
    </div>
  );
}

export interface Spark { id: number; x: number; y: number }

/** One for every tap on the sky, in the colours of the world that is looking */
export function TapFireworks({ sparks, neon, onDone }: { sparks: Spark[]; neon: boolean; onDone: (id: number) => void }) {
  const colors = neon ? ["#FF3D8B", "#C8FF3D", "#4DD8FF", "#B388FF"] : COLORS;
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {sparks.map((s) => <Burst key={s.id} x={s.x} y={s.y} unit="px" size={130 + (s.id % 3) * 28} color={colors[s.id % colors.length]} delay={0} onDone={() => onDone(s.id)} />)}
    </div>
  );
}
