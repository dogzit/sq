"use client";

import { useState, useSyncExternalStore } from "react";
import { EyeOff, HandHeart, PartyPopper, Shuffle } from "lucide-react";
import { everyMinute } from "@/lib/clock";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { OUT_HOUR, dayOptions } from "@/lib/secret-content";
import { dayName, weekday } from "@/lib/time-words";
import type { Act } from "./act";

const STEPS = [
  { icon: Shuffle, text: "Сугалаагаар хүн бүрд нэг найз оногдоно. Хэн болохыг нь чи л мэднэ" },
  { icon: HandHeart, text: "Түүнд чимээгүйхэн сайн зүйл хийж, өдөрт нэг нууц илгээмж явуулна" },
  { icon: PartyPopper, text: `Сонгосон өдрийн ${OUT_HOUR}:00 цагт хэн хэнийх байсан нь ил болно` },
  { icon: EyeOff, text: "Юм худалдаж авах, мессеж бичих хэрэггүй. Нэрээ нуугаад л болоо" },
];

export const HowItWorks = () => (
  <ul className="space-y-3.5 @2xl:space-y-5">
    {STEPS.map(({ icon: Icon, text }) => (
      <li key={text} className="flex items-center gap-3.5 font-medium leading-snug">
        <Icon size={24} className="flex-shrink-0 text-neon-gold" aria-hidden="true" /> {text}
      </li>
    ))}
  </ul>
);

/** The day on which it all comes out, and the button that starts the game */
export function DayPick({ act, busy, onStarted }: { act: Act; busy: boolean; onStarted?: () => void }) {
  // The HTML of the page may be weeks old, so only the browser knows what day it is
  const today = useSyncExternalStore(everyMinute, () => mongoliaDateKey(), () => null);
  const options = today ? dayOptions(today) : [];
  const [picked, setPicked] = useState<string | null>(null);
  const day = (options.find((o) => o.day === picked) ?? options.find((o) => o.holiday) ?? options.find((o) => o.left === 7))?.day;

  return (
    <>
      <div role="radiogroup" aria-label="Нууц хэзээ задрах вэ?" className="grid grid-cols-2 gap-2.5">
        {options.map((o) => {
          const on = o.day === day;
          return (
            <button key={o.day} role="radio" aria-checked={on} onClick={() => setPicked(o.day)} className={`press rounded-2xl px-4 py-3 text-left ${on ? "bg-volt text-ink" : "bg-secondary"}`}>
              <span className="block font-display text-[17px] font-extrabold leading-tight tnum">{dayName(o.day)}</span>
              <span className={`mt-0.5 block text-[13px] font-semibold leading-tight ${on ? "" : "text-muted-foreground"}`}>{o.holiday ?? `${weekday(o.day)}, ${o.left} хоног`}</span>
            </button>
          );
        })}
      </div>
      <button disabled={busy || !day} onClick={async () => day && (await act({ action: "start", day })) && onStarted?.()} className="btn-game mt-4 w-full !py-4 text-base">Эхлүүлэх</button>
      <p className="mt-3 text-center text-[13px] text-muted-foreground">Багийнхан чинь мэдэгдэл аваад өөрсдөө нэгдэнэ.</p>
    </>
  );
}
