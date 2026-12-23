"use client";

import { useState } from "react";
import PillarIcon from "@/components/PillarIcon";
import type { Lang } from "@/lib/landing-copy";
import { PILLARS, PILLAR_INFO, type Pillar } from "@/lib/pillars";

// Checked steps of the pillar colours for a dark surface. The bright UI shades are too light for data marks.
const FILL: Record<Pillar, string> = {
  MOVE: "#86AE12",
  CREATE: "#EE3A82",
  CONNECT: "#1E9BC2",
  KIND: "#C98A0E",
  EXPLORE: "#8B6CF5",
};

const day = (key: string) => `${key.slice(5, 7)}/${key.slice(8, 10)}`;

function niceMax(n: number): number {
  if (n <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 5, 10].map((m) => m * step).find((m) => m >= n)!;
}

export function WeeklyColumns({ data, lang }: { data: { week: string; count: number }[]; lang: Lang }) {
  const [at, setAt] = useState<number | null>(null);
  const W = 640, H = 240, left = 34, bottom = 26, top = 22;
  const max = niceMax(Math.max(...data.map((d) => d.count)));
  const slot = (W - left) / data.length;
  const bar = Math.min(24, slot - Math.min(6, slot * 0.35));
  // About five dates fit under the columns on a phone
  const every = Math.ceil(data.length / 5);
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const peak = data.reduce((best, d, i) => (d.count > data[best].count ? i : best), 0);
  const labelled = new Set([peak, data.length - 1]);
  const unit = lang === "en" ? "quests" : "quest";

  return (
    <figure>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={lang === "en" ? "Approved quests per week" : "Долоо хоног бүр батлагдсан quest"}>
          {[0, max / 2, max].map((v) => (
            <g key={v}>
              <line x1={left} x2={W} y1={y(v)} y2={y(v)} stroke="#2A263C" strokeWidth="1" />
              <text x={left - 8} y={y(v) + 5} textAnchor="end" fontSize="14" fill="#A09AB8" className="tnum">{v}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = left + slot * i + (slot - bar) / 2;
            const h = Math.max(0, y(0) - y(d.count));
            const r = Math.min(4, h);
            return (
              <g key={d.week}>
                {h > 0 && (
                  <path
                    d={`M${x} ${y(0)} V${y(d.count) + r} q0 ${-r} ${r} ${-r} h${bar - 2 * r} q${r} 0 ${r} ${r} V${y(0)} Z`}
                    fill="#86AE12"
                    opacity={at === null || at === i ? 1 : 0.45}
                  />
                )}
                {labelled.has(i) && at === null && d.count > 0 && (
                  <text x={x + bar / 2} y={y(d.count) - 7} textAnchor="middle" fontSize="15" fontWeight="700" fill="#F1EFF9" className="tnum">{d.count}</text>
                )}
                {(i === data.length - 1 || (i % every === 0 && data.length - 1 - i >= every * 0.7)) && (
                  <text x={i === data.length - 1 ? W : x + bar / 2} y={H - 6} textAnchor={i === data.length - 1 ? "end" : "middle"} fontSize="14" fill="#A09AB8" className="tnum">{day(d.week)}</text>
                )}
                <rect
                  x={left + slot * i}
                  y={top}
                  width={slot}
                  height={H - top - bottom}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${day(d.week)}: ${d.count} ${unit}`}
                  onPointerEnter={() => setAt(i)}
                  onPointerLeave={() => setAt(null)}
                  onFocus={() => setAt(i)}
                  onBlur={() => setAt(null)}
                />
              </g>
            );
          })}
        </svg>
        {at !== null && (
          <div
            className="pointer-events-none absolute -top-3 rounded-xl bg-[#F1EFF9] px-3 py-1.5 text-[13px] font-semibold text-[#16131F] tnum"
            style={{ left: `${((left + slot * (at + 0.5)) / W) * 100}%`, transform: `translateX(${at < 2 ? "-20%" : at > data.length - 3 ? "-80%" : "-50%"})` }}
          >
            {day(data[at].week)}: {data[at].count} {unit}
          </div>
        )}
      </div>
    </figure>
  );
}

export function PillarBars({ counts, lang }: { counts: Record<Pillar, number>; lang: Lang }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <ul className="space-y-4">
      {PILLARS.map((p) => (
        <li key={p} className="grid grid-cols-[7.5rem_1fr] items-center gap-3">
          <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
            <PillarIcon pillar={p} size={18} style={{ color: FILL[p] }} /> {PILLAR_INFO[p][lang]}
          </span>
          <span className="flex items-center gap-2.5">
            <span className="h-5 rounded-r-[4px]" style={{ width: `${(counts[p] / max) * 82}%`, minWidth: counts[p] ? 4 : 0, background: FILL[p] }} />
            <span className="font-display text-[15px] font-bold tnum">{counts[p]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PulseLine({ points, min, max, label }: { points: { week: string; value: number; answers: number }[]; min: number; max: number; label: string }) {
  const W = 300, H = 120, pad = 10;
  const last = points[points.length - 1];
  const x = (i: number) => pad + ((W - pad * 2 - 34) * i) / Math.max(1, points.length - 1);
  const y = (v: number) => H - 20 - ((H - 36) * (v - min)) / (max - min);
  return (
    <figure>
      <figcaption className="text-[15px] font-semibold leading-snug">{label}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`${label}: ${points.map((p) => `${day(p.week)} ${p.value}`).join(", ")}`}>
        {[min, max].map((v) => (
          <line key={v} x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke="#2A263C" strokeWidth="1" />
        ))}
        <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="#86AE12" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={p.week} cx={x(i)} cy={y(p.value)} r="4.5" fill="#86AE12" stroke="#0B0A12" strokeWidth="2">
            <title>{`${day(p.week)}: ${p.value} (n=${p.answers})`}</title>
          </circle>
        ))}
        <text x={x(points.length - 1) + 10} y={y(last.value) + 5} fontSize="15" fontWeight="700" fill="#F1EFF9" className="tnum">{last.value}</text>
        <text x={pad} y={H - 4} fontSize="11" fill="#A09AB8" className="tnum">{day(points[0].week)}</text>
        {points.length > 1 && <text x={x(points.length - 1)} y={H - 4} textAnchor="middle" fontSize="11" fill="#A09AB8" className="tnum">{day(last.week)}</text>}
      </svg>
    </figure>
  );
}
