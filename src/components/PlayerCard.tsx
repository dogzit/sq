"use client";

import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import CityScene from "@/components/boss/CityScene";
import CountUp from "@/components/CountUp";
import PillarIcon from "@/components/PillarIcon";
import TitleTag from "@/components/TitleTag";
import { PILLARS, PILLAR_INFO, type Pillar } from "@/lib/pillars";
import { levelProgress, xpToNextLevel } from "@/lib/utils";

/** The top of a profile: the player standing in the city, with level progress under the name. */
export default function PlayerCard({
  user,
  avatar,
  children,
}: {
  user: { displayName: string; username: string; bio?: string | null; equippedTitle?: string | null; xp: number; level: number; streak: number };
  avatar: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <CityScene wordsLeft peaks={false} tree="phone" className="px-4 pb-6 pt-[4.5rem] text-center lg:mx-8 lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-x-7 lg:rounded-[2rem] lg:px-9 lg:py-9 lg:text-left xl:grid-cols-[auto_minmax(0,1fr)_22rem] xl:py-12">
      <motion.div
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        className="flex justify-center"
      >
        {avatar}
      </motion.div>
      <div className="min-w-0">
        <h2 className="mt-3 break-words font-display text-2xl font-extrabold leading-tight [text-shadow:0_2px_12px_rgba(0,0,0,.6)] lg:mt-0 lg:text-4xl lg:font-black">{user.displayName}</h2>
        <p className="text-sm font-medium text-white/85 [text-shadow:0_1px_6px_rgba(0,0,0,.7)] lg:mt-1 lg:text-base">@{user.username}</p>
        {user.equippedTitle && <TitleTag title={user.equippedTitle} size="lg" className="mt-2 lg:mt-3" />}
        {user.bio && <p className="mx-auto mt-2 max-w-xs text-[15px] leading-snug [text-shadow:0_1px_6px_rgba(0,0,0,.7)] lg:mx-0 lg:mt-3 lg:max-w-sm">{user.bio}</p>}
      </div>

      <div className="mx-auto mt-5 max-w-sm rounded-2xl bg-[#0B0A12] p-4 text-left lg:col-span-2 lg:mx-0 lg:max-w-none lg:p-5 xl:col-span-1 xl:mt-0">
        <div className="flex items-end justify-between gap-3">
          <span className="font-display text-lg font-bold leading-none">{user.level}-р түвшин</span>
          <span className="inline-flex items-center gap-1 font-display text-lg font-bold leading-none text-[#FF8A3D]">
            <Flame size={20} fill="currentColor" aria-hidden="true" />
            <span className="tnum">{user.streak}</span>
            <span className="text-[13px] font-semibold text-white/80">өдөр</span>
          </span>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/15">
          <motion.div
            className="h-full rounded-full bg-[#C8FF3D]"
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(3, levelProgress(user.xp) * 100)}%` }}
            transition={{ duration: 0.9, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
        <p className="mt-2 flex justify-between text-[13px] font-medium text-white/80">
          <span><CountUp value={user.xp} /> XP</span>
          <span className="tnum">дараагийнх хүртэл {xpToNextLevel(user.xp).toLocaleString("en-US")}</span>
        </p>
        {children}
      </div>
    </CityScene>
  );
}

/** What kind of quests this player does, and which direction is still empty. */
export function PillarMix({ counts }: { counts: Record<Pillar, number> }) {
  const max = Math.max(1, ...Object.values(counts));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const weakest = PILLARS.reduce((low, p) => (counts[p] < counts[low] ? p : low), PILLARS[0]);
  return (
    <div>
      <ul className="flex items-end justify-between gap-2 @xl:gap-3">
        {PILLARS.map((p, i) => (
          <li key={p} data-pillar={p} className="flex flex-1 flex-col items-center gap-2">
            <span className="font-display text-sm font-bold tnum">{counts[p]}</span>
            <motion.span
              className="pillar-solid flex w-full max-w-14 items-end justify-center rounded-xl pb-2 @xl:max-w-none @xl:rounded-2xl"
              initial={{ height: 36 }}
              whileInView={{ height: 36 + (counts[p] / max) * 74 }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 200, damping: 18, delay: i * 0.05 }}
            >
              <PillarIcon pillar={p} size={20} />
            </motion.span>
            <span className="text-[12px] font-semibold text-muted-foreground">{PILLAR_INFO[p].mn}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[15px] leading-snug text-muted-foreground">
        {total === 0
          ? "Дараагийн quest-ээс чинь эхлээд чиний дүр зураг энд гарна."
          : `Хамгийн бага нь «${PILLAR_INFO[weakest].mn}». Дараагийн удаа үүнээс сонгоод үз.`}
      </p>
    </div>
  );
}
