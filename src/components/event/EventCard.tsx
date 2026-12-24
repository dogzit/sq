"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import Boss from "@/components/boss/Boss";
import { everyMinute } from "@/lib/clock";
import { eventWhen, newYearNight, type GameEvent } from "@/lib/events";
import { SHOP_ITEMS } from "@/lib/shop-catalog";
import { useEvent } from "@/lib/swr";
import EventRow from "./EventRow";

/** Snow that lies on the upper edge of a card and hangs over it */
const SnowCap = () => (
  <svg viewBox="0 0 400 30" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[26px] w-full" aria-hidden="true">
    <path d="M0 0 H400 V9 C395 21 381 21 376 12 C371 27 350 30 344 14 C338 21 325 21 320 12 C312 25 291 24 286 11 C279 18 266 17 261 10 C254 29 229 30 222 13 C216 20 203 20 198 11 C189 23 170 22 164 11 C158 18 146 18 141 10 C133 28 109 29 102 13 C96 20 82 20 77 11 C69 24 49 24 43 12 C37 20 24 20 19 11 C14 20 4 19 0 11 Z" fill="#fff" />
  </svg>
);

/** A golden border as on a deel, and paper lace as on a letter */
const Pattern = () => (
  <svg className="absolute inset-x-0 top-0 h-[22px] w-full" aria-hidden="true">
    <defs>
      <pattern id="event-pattern" width="26" height="22" patternUnits="userSpaceOnUse">
        <path d="M1 16 V6 H19 V13 H9 V10 M19 16 H27 M-7 16 H1" fill="none" stroke="#FFD564" strokeWidth="2.4" strokeLinecap="square" />
      </pattern>
    </defs>
    <rect width="100%" height="22" fill="#0A3466" />
    <rect width="100%" height="22" fill="url(#event-pattern)" />
    <path d="M0 21 H4000" stroke="#FFD564" strokeWidth="2" />
  </svg>
);
const Lace = () => (
  <svg className="absolute inset-x-0 top-0 h-[24px] w-full" aria-hidden="true">
    <defs>
      <pattern id="event-lace" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M0 0 H24 V10 A12 11 0 0 1 0 10 Z" fill="#fff" />
        <circle cx="12" cy="13" r="2.600" fill="#7A1E7E" /><circle cx="5.500" cy="8" r="1.700" fill="#7A1E7E" /><circle cx="18.500" cy="8" r="1.700" fill="#7A1E7E" />
      </pattern>
    </defs>
    <rect width="100%" height="24" fill="url(#event-lace)" />
  </svg>
);
const EDGE = { snow: SnowCap, pattern: Pattern, lace: Lace };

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
  const Edge = EDGE[event.look.edge];
  return (
    <Link href="/event" className="press relative block overflow-hidden rounded-[1.5rem] text-white" style={{ background: event.look.card }}>
      <Edge />
      <div className="flex items-center justify-between gap-2 px-4 pt-10">
        <h2 className="font-display text-[1.35rem] font-black leading-tight">{event.name}</h2>
        <ChevronRight size={20} className="flex-shrink-0" aria-hidden="true" />
      </div>
      <div className="flex items-end pr-4">
        <Boss id={event.boss.id} className={`-mb-9 -ml-1 mt-1 w-auto flex-shrink-0 ${live && event.look.row === "boov" ? "h-[208px]" : "h-[172px]"}`} />
        <div className={`min-w-0 flex-1 pb-4 pt-1 ${live ? "" : "self-center"}`}>
          <p className="text-[13px] font-medium leading-snug">{live ? nextStep(event, done) : event.boss.line}</p>
          {live ? <EventRow event={event} lit={done} className="mt-2" /> : null}
          <p className={`inline-flex items-center gap-1 text-[13px] font-bold ${live && event.look.row !== "boov" ? "" : "mt-2"}`} style={{ color: event.look.accent }}>
            <Clock size={14} aria-hidden="true" /> {eventWhen(event)}
          </p>
        </div>
      </div>
    </Link>
  );
}
