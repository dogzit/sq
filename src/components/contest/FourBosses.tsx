"use client";

import { motion } from "framer-motion";
import Boss from "@/components/boss/Boss";
import type { BossId } from "@/lib/bosses";
import { healthOfFour } from "@/lib/contest-rules";

/** The two behind fall first, and the one in the middle of the picture falls last. */
const GANG: { id: BossId; place: string }[] = [
  { id: "PING", place: "left-0 bottom-[24%] w-[32%]" },
  { id: "LIKE", place: "right-0 bottom-[24%] w-[32%]" },
  { id: "AUTOPLAY", place: "left-[16%] bottom-[3%] w-[36%]" },
  { id: "SCROLL", place: "right-[13%] bottom-0 w-[40%]" },
];

/** The four weekly bosses, shoulder to shoulder. They share one life. */
export default function FourBosses({ hp, maxHp, still = false, className = "" }: { hp: number; maxHp: number; still?: boolean; className?: string }) {
  const health = healthOfFour(hp, maxHp);
  return (
    <div className={`relative aspect-[10/7] ${className}`} aria-hidden="true">
      {GANG.map((b, i) => (
        <motion.div
          key={b.id}
          initial={still ? false : { y: -70, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 170, damping: 15, delay: i * 0.12 }}
          className={`absolute ${b.place}`}
        >
          <Boss id={b.id} mood={health[i] === 0 ? "defeated" : "idle"} health={health[i]} still={still} className="h-auto w-full" />
        </motion.div>
      ))}
    </div>
  );
}
