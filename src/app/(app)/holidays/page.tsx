"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Mail } from "lucide-react";
import Friend from "@/components/holiday/Friend";
import HolidayScene, { HolidaySky } from "@/components/holiday/HolidayScene";
import Switch from "@/components/Switch";
import TopBar from "@/components/TopBar";
import { everyMinute } from "@/lib/clock";
import { buzz } from "@/lib/haptics";
import { setDecorated, tryOn, useDecorated, useHoliday, useTrying } from "@/lib/holiday-dress";
import { birthdayKey, comingHolidays, whenIs, type Coming } from "@/lib/holidays";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { useSnowman } from "@/lib/snowman";
import { useUser } from "@/lib/swr";
import { turnPage } from "@/lib/turn-page";

/** A holiday to try on. One press, and the whole app wears it. */
function Tile({ coming, on }: { coming: Coming; on: boolean }) {
  const { holiday } = coming;
  const snowman = useSnowman();
  return (
    <button
      aria-pressed={on}
      onClick={(e) => {
        buzz();
        const tile = e.currentTarget;
        const place = () => tile.getBoundingClientRect().top;
        const before = place();
        turnPage(tile, "light", async () => {
          tryOn(on ? null : holiday.id);
          // The scene above has another height for every holiday. The tile stays under the finger.
          await new Promise((done) => setTimeout(done));
          scrollBy({ top: place() - before, behavior: "instant" });
        });
      }}
      // Thirteen of them: the last one is alone in its row on every screen
      className={`press group relative isolate flex flex-col items-center overflow-hidden rounded-[1.4rem] px-2 pb-3.5 pt-4 text-center text-white last:col-span-full ${on ? "ring-[3px] ring-volt ring-offset-[3px] ring-offset-background" : ""}`}
    >
      <HolidaySky holiday={holiday} words={false} />
      <Friend id={holiday.id} snowman={snowman} className="h-24 w-auto transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:rotate-3 lg:h-28" />
      {/* White words need a dark ground, whatever the sky is */}
      <span className="absolute inset-x-0 bottom-0 -z-10 h-24" style={{ background: `linear-gradient(0deg, ${holiday.sky[0]}F2, ${holiday.sky[0]}CC 55%, ${holiday.sky[0]}00)` }} aria-hidden="true" />
      <span className="mt-2 font-display text-[15px] font-extrabold leading-tight">{holiday.name}</span>
      <span className="mt-1 text-[12.5px] font-semibold leading-tight tnum">{whenIs(coming) ?? "Чиний өдөр"}</span>
      {on && <span className="absolute right-2 top-2 flex h-7 w-7 animate-in zoom-in-50 items-center justify-center rounded-full bg-volt text-ink duration-300"><Check size={17} strokeWidth={3.5} aria-hidden="true" /></span>}
    </button>
  );
}

/** What is celebrated next, and how the app looks on every holiday of the year */
export default function HolidaysPage() {
  const { user } = useUser();
  // The HTML of this page may be weeks old, so only the browser knows what day it is
  const today = useSyncExternalStore(everyMinute, () => mongoliaDateKey(), () => null);
  const worn = useHoliday();
  const trying = useTrying();
  const decorated = useDecorated();
  const all = today ? comingHolidays(birthdayKey(user?.birthDate, Number(today.slice(0, 4))), today) : [];
  const shown = all.find((c) => c.holiday.id === (trying ?? worn)?.id) ?? all[0];

  return (
    <>
      <TopBar title="Баяр" showBack />
      <div className="mx-auto max-w-2xl px-4 pt-7 lg:mx-0 lg:max-w-none lg:px-8 lg:pt-6">
        {shown ? (
          <HolidayScene key={shown.holiday.id} holiday={shown.holiday} note={whenIs(shown) ?? undefined}>
            <Link href={`/holidays/card?day=${shown.holiday.id}`} className="btn-game inline-flex items-center gap-2 !px-4 !py-3">
              <Mail size={18} aria-hidden="true" /> Мэндчилгээ хийх
            </Link>
          </HolidayScene>
        ) : (
          <div className="skeleton-shimmer h-60 rounded-[1.5rem]" />
        )}

        <section className="mt-7 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">Баярын чимэглэл</h2>
            <p className="mt-0.5 text-sm leading-snug text-muted-foreground">Баяр болгонд апп өнгө, тэнгэр, чимэглэлээ өөрөө сольдог.</p>
          </div>
          <Switch on={decorated} label="Баярын чимэглэл" onClick={() => setDecorated(!decorated)} />
        </section>

        <section className="mt-8">
          <h2 className="font-display text-lg font-bold lg:text-xl">Өмсгөж үзэх</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Нэгийг нь дар: апп бүхэлдээ хувцсаа солино.</p>
          <div className="mt-4 grid grid-cols-2 gap-3 min-[30rem]:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {all.length > 0
              ? all.map((c) => <Tile key={c.holiday.id} coming={c} on={c.holiday.id === worn?.id} />)
              : Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton-shimmer h-40 rounded-[1.4rem]" />)}
          </div>
        </section>
      </div>
    </>
  );
}
