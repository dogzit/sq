"use client";

import { motion } from "framer-motion";

/** Boss health. The white layer trails behind the pink one, so every hit is seen leaving. */
export default function HpBar({ hp, max, className = "" }: { hp: number; max: number; className?: string }) {
  const share = max > 0 ? Math.max(0, Math.min(1, hp / max)) : 0;
  return (
    <div
      className={`relative h-5 overflow-hidden rounded-[7px] bg-black/55 ring-2 ring-black/70 ${className}`}
      role="meter"
      aria-label="Boss-ын амь"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={hp}
    >
      <motion.div
        className="absolute inset-0 origin-left bg-white"
        initial={false}
        animate={{ scaleX: share }}
        transition={{ duration: 0.9, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.div
        className="absolute inset-0 origin-left"
        style={{ background: "linear-gradient(180deg, #FF7AB0 0%, #FF3D8B 45%, #D31563 100%)" }}
        initial={false}
        animate={{ scaleX: share }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      />
      {/* Notches */}
      <div
        className="absolute inset-0 opacity-40"
        style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0 calc(10% - 2px), #000 calc(10% - 2px) 10%)" }}
      />
      <span className="absolute inset-0 flex items-center justify-center font-display text-[11px] font-bold leading-none text-white tnum [text-shadow:0_1px_2px_#000]">
        {hp.toLocaleString("en-US")} / {max.toLocaleString("en-US")}
      </span>
    </div>
  );
}
