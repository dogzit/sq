"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import Boss from "@/components/boss/Boss";
import { everyMinute } from "@/lib/clock";
import { eventWhen, newYearNight, type GameEvent } from "@/lib/events";
import { SHOP_ITEMS } from "@/lib/shop-catalog";
import { useEvent } from "@/lib/swr";
import Garland from "./Garland";

/** Snow that lies on the upper edge of a card and hangs over it */
const SnowCap = () => (
  <svg viewBox="0 0 400 30" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[26px] w-full" aria-hidden="true">
    <path d="M0 0 H400 V9 C395 21 381 21 376 12 C371 27 350 30 344 14 C338 21 325 21 320 12 C312 25 291 24 286 11 C279 18 266 17 261 10 C254 29 229 30 222 13 C216 20 203 20 198 11 C189 23 170 22 164 11 C158 18 146 18 141 10 C133 28 109 29 102 13 C96 20 82 20 77 11 C69 24 49 24 43 12 C37 20 24 20 19 11 C14 20 4 19 0 11 Z" fill="#fff" />
  </svg>
);

/** What the next finished quest brings closer. */
function nextStep(event: GameEvent, done: number): string {
  if (done === 0) return event.line;
  const next = event.rewards.find((r) => r.need > done);
  if (!next) return "Бүгдийг хийлээ. Чи үнэхээр чадлаа!";
  const kind = SHOP_ITEMS.find((i) => i.value === next.value)?.itemType === "TITLE" ? "цол" : "хүрээ";
  return `Дахиад ${next.need - done} quest хийвэл ${kind} чинийх`;
}

/** The way from the first page to the event. On New Year's Eve it only says one thing. */
export default function EventCard() {
  const night = useSyncExternalStore(everyMinute, () => newYearNight(), () => null);
  const { event, live, progress } = useEvent();

  if (night) {
    return (
      <section className="relative overflow-hidden rounded-[1.5rem] bg-[#8E1030] px-5 pb-6 pt-11 text-center text-white">
        <SnowCap />
        <h2 className="font-display text-2xl font-black leading-tight [text-wrap:balance]">{night === "before" ? "Шинэ жил болох гэж байна" : "Шинэ жилийн мэнд!"}</h2>
        <p className="mx-auto mt-2 max-w-[17rem] text-[15px] font-medium leading-snug">Утсаа тавиад, хажууд байгаа хүнээ тэвэр. Quest маргааш ч энд байна.</p>
      </section>
    );
  }
  if (!event) return null;

  const done = progress?.done ?? 0;
  return (
    <Link href="/event" className="press relative block overflow-hidden rounded-[1.5rem] bg-[#8E1030] text-white">
      <SnowCap />
      <div className="flex items-end pr-4 pt-7">
        <Boss id={event.boss.id} className="-mb-10 -ml-1 h-[172px] w-auto flex-shrink-0" />
        <div className="min-w-0 flex-1 pb-4 pt-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-black leading-tight">{event.name}</h2>
            <ChevronRight size={20} className="flex-shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-0.5 text-[13px] font-medium leading-snug">{live ? nextStep(event, done) : event.boss.line}</p>
          {live ? <Garland lit={done} count={event.quests.length} gifts={event.rewards.map((r) => r.need)} className="mt-2" /> : null}
          <p className={`inline-flex items-center gap-1 text-[13px] font-bold text-[#FFD564] ${live ? "" : "mt-2"}`}>
            <Clock size={14} aria-hidden="true" /> {eventWhen(event)}
          </p>
        </div>
      </div>
    </Link>
  );
}
