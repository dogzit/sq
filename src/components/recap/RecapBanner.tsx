"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Boss from "@/components/boss/Boss";
import { bossOfWeek } from "@/lib/bosses";
import { everyMinute, useWeekKey } from "@/lib/clock";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { LOOKS, type Look } from "@/lib/story";
import { useRecap } from "@/lib/swr";
import { timeWords } from "@/lib/time-words";

const HOUR = 60 * 60 * 1000;
/** From Sunday noon until Monday night people look back at their week. Which one, or null on the other days. */
function weekToShow(now = Date.now()): string | null {
  const local = new Date(now + 8 * HOUR);
  if (local.getUTCDay() === 0 && local.getUTCHours() >= 12) return mongoliaWeekKey(new Date(now));
  if (local.getUTCDay() === 1) return mongoliaWeekKey(new Date(weekBounds(mongoliaWeekKey(new Date(now))).start.getTime() - 1));
  return null;
}
/** Fewer quests than this are nothing to show around */
const ENOUGH = 3;

function Mini({ look, className, children }: { look: Look; className: string; children?: React.ReactNode }) {
  return (
    <span className={`absolute block h-[9.5rem] w-[5.35rem] overflow-hidden rounded-xl shadow-[0_10px_24px_-8px_rgba(0,0,0,.6)] ring-2 ring-[#14170A] ${className}`} style={{ background: `linear-gradient(180deg, ${LOOKS[look].sky.join(", ")})` }}>
      {children}
    </span>
  );
}

/** The way to the cards. The first page shows it only when a week has just ended well, and `always` keeps it. */
export default function RecapBanner({ always = false }: { always?: boolean }) {
  const week = useSyncExternalStore(everyMinute, () => weekToShow(), () => null);
  const thisWeek = useWeekKey();
  const { recap } = useRecap(always || !!week);

  const best = (recap?.teams ?? [])
    .flatMap((t) => t.weeks.filter((w) => (always ? w === t.weeks[0] : w.week === week)).map((w) => ({ ...w, id: t.id, name: t.name })))
    .sort((a, b) => b.minutes - a.minutes)[0];
  if (!always && (!best || best.quests < ENOUGH)) return null;

  const time = best && timeWords(best.minutes);
  const boss = best?.boss ?? { id: bossOfWeek(thisWeek).id, beaten: false };
  return (
    <Link href={best ? `/recap?team=${best.id}` : "/recap"} className="press @container relative flex h-[8.75rem] items-center overflow-hidden rounded-[1.5rem] bg-volt text-ink">
      {/* The banner stands in narrow and wide columns, so its own width decides how far the words may go */}
      <span className="relative z-10 block w-[54%] pl-5 @md:w-[60%]">
        <span className="block font-display text-[1.25rem] font-black leading-[1.05] @md:text-[1.35rem]">{time ? `${time.value} ${time.unit} утасгүй` : "Долоо хоногийн карт"}</span>
        <span className="mt-1.5 block text-[13px] font-semibold leading-snug [overflow-wrap:anywhere]">{best ? `«${best.name}» багийн карт бэлэн. Story-доо тавь.` : "Хийсэн quest-ээ story-д тавих зураг болго."}</span>
      </span>
      <span className="absolute inset-y-0 right-0 w-[42%]" aria-hidden="true">
        <Mini look="dawn" className="right-[3.5rem] top-9 -rotate-12 @max-xs:hidden @md:right-[4.4rem] @md:top-7" />
        <Mini look="night" className="right-4 top-3 rotate-6">
          <Boss id={boss.id} mood={boss.beaten ? "defeated" : "idle"} health={boss.beaten ? 0 : 0.6} still className="mx-auto mt-3 h-[6.6rem] w-auto" />
          <span className="absolute inset-x-0 bottom-1.5 text-center font-display text-lg font-black leading-none text-[#C8FF3D]">{time?.value ?? ""}</span>
        </Mini>
      </span>
    </Link>
  );
}
