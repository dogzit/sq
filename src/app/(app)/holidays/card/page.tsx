"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { Download, Send } from "lucide-react";
import { toast } from "sonner";
import Friend from "@/components/holiday/Friend";
import { Hanging } from "@/components/holiday/HolidayString";
import TopBar from "@/components/TopBar";
import { everyMinute } from "@/lib/clock";
import { saveFile, sendFile } from "@/lib/canvas";
import { GREETING, STRING_BOX, drawGreeting } from "@/lib/greeting-art";
import { buzz } from "@/lib/haptics";
import { useHoliday } from "@/lib/holiday-dress";
import { birthdayKey, comingHolidays, holidayById, type HolidayId } from "@/lib/holidays";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { useSnowman } from "@/lib/snowman";
import { useUser } from "@/lib/swr";
import { useDrawing } from "@/lib/use-drawing";

const FIELD = "w-full rounded-xl border border-border bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus:border-volt";
const PEOPLE = ["Ээж", "Аав", "Эмээ", "Өвөө", "Багш", "Найз"];
const OWN = -1;

/** The value once nobody has changed it for a moment, so the card is not painted for every letter */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

function CardMaker() {
  const { user } = useUser();
  const params = useSearchParams();
  const worn = useHoliday();
  const snowman = useSnowman();
  // The HTML of this page may be weeks old, so only the browser knows what day it is
  const today = useSyncExternalStore(everyMinute, () => mongoliaDateKey(), () => null);
  const all = today ? comingHolidays(birthdayKey(user?.birthDate, Number(today.slice(0, 4))), today) : [];

  const [chosen, setChosen] = useState<HolidayId | null>(null);
  const holiday = holidayById(chosen ?? params.get("day")) ?? worn ?? all[0]?.holiday ?? null;
  const [to, setTo] = useState("");
  const [name, setName] = useState<string | null>(null);
  const from = name ?? user?.displayName ?? "";
  const [pick, setPick] = useState(0);
  const [own, setOwn] = useState("");
  const words = pick === OWN ? own.trim() : (holiday?.wishes[pick] ?? "");

  const live = JSON.stringify([to.trim(), from.trim(), words]);
  const [toNow, fromNow, wordsNow] = JSON.parse(useSettled(live, 260)) as string[];
  const settled = live === JSON.stringify([toNow, fromNow, wordsNow]);
  // Another day comes at once, only the letters wait
  const text = holiday && pick !== OWN ? words : wordsNow;
  const year = today ? Number(today.slice(0, 4)) + (today.slice(5) > "01-31" ? 1 : 0) : 0;

  const art = useRef<HTMLDivElement>(null);
  /** The row of days starts at the day that is worn or asked for */
  const placed = useRef(false);
  const { drawing, last, failed } = useDrawing(
    `${holiday?.id} ${snowman.hat} ${snowman.scarf} ${year} ${JSON.stringify([toNow, fromNow, text])}`,
    // Nothing to paint before the browser knows the day
    () => (holiday && year ? drawGreeting(art.current!, { holiday, to: toNow, from: fromNow, words: text }, year) : new Promise(() => {})),
    `sidequest-${holiday?.id}`,
  );
  const ready = settled ? drawing : null;
  const shown = drawing ?? last;
  const canSend = !!shown && !!navigator.canShare?.({ files: [shown.file] });

  async function send() {
    if (!ready) return;
    buzz();
    const how = await sendFile(ready.file);
    if (how === "closed") return;
    confetti({ particleCount: 90, spread: 85, origin: { y: 0.4 }, colors: ["#C8FF3D", "#FF3D8B", "#FFC83D", "#FFFFFF"], disableForReducedMotion: true });
    toast.success(how === "sent" ? "Мэндчилгээ явлаа" : "Зураг татагдлаа. Одоо илгээгээрэй");
  }

  // A ready sentence may speak to one person: the name and the sentence go together
  function sendTo(who: string) {
    setTo(to === who ? "" : who);
    const fits = holiday?.wishes.findIndex((w) => w.startsWith(`${who} `)) ?? -1;
    if (pick !== OWN && fits >= 0) setPick(fits);
  }
  function say(i: number) {
    setPick(i);
    const who = PEOPLE.find((p) => holiday?.wishes[i].startsWith(`${p} `));
    if (who && (!to || PEOPLE.includes(to))) setTo(who);
  }

  if (!holiday) return <div className="skeleton-shimmer mx-auto mt-7 aspect-[3/4] w-full max-w-sm rounded-[1.5rem]" />;
  const chip = "press inline-flex min-h-11 items-center rounded-full px-4 text-[14px] font-bold";

  return (
    <div className="mx-auto max-w-2xl px-4 pt-7 lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-x-10 lg:px-8 lg:pt-6">
      {/* What the card is made of. Nobody sees it here: the card takes a picture of it. */}
      <div ref={art} aria-hidden="true" className="pointer-events-none fixed left-[-200vw] top-0 h-px w-px overflow-hidden">
        <Friend key={holiday.id} id={holiday.id} snowman={snowman} art="friend" />
        <svg data-art="string" viewBox={STRING_BOX.join(" ")}><Hanging id={holiday.id} wire="#FFFFFF" /></svg>
      </div>

      <div className="lg:sticky lg:top-24 lg:col-start-1 lg:row-start-1 lg:self-start">
        <motion.div
          key={holiday.id}
          initial={{ opacity: 0, scale: 0.92, rotate: -2.5 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className="mx-auto w-full max-w-[min(24rem,48dvh)] overflow-hidden rounded-[1.5rem] shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)] lg:max-w-none"
          style={{ aspectRatio: `${GREETING.w} / ${GREETING.h}`, background: `linear-gradient(180deg, ${holiday.sky.join(", ")})` }}
        >
          {shown ? (
            // A long press on the phone can save it too
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown.url} alt={`${holiday.wish}${toNow && ` Хэнд: ${toNow}.`} ${text}${fromNow && ` Хэнээс: ${fromNow}.`}`} draggable={false} className="h-full w-full" style={{ WebkitTouchCallout: "default" }} />
          ) : failed ? (
            <p className="flex h-full items-center justify-center p-8 text-center font-semibold text-white">Карт зурж чадсангүй. Хуудсаа дахин ачаална уу.</p>
          ) : (
            <span className="sr-only" role="status">Карт зурж байна</span>
          )}
        </motion.div>
        <div className="mx-auto mt-4 flex max-w-sm gap-3 lg:max-w-none">
          <button onClick={send} disabled={!ready} className="btn-game inline-flex flex-1 items-center justify-center gap-2 !py-4 text-base">
            {canSend || !shown ? <><Send size={20} aria-hidden="true" /> Илгээх</> : <><Download size={20} aria-hidden="true" /> Зураг татах</>}
          </button>
          {canSend && (
            <button onClick={() => ready && saveFile(ready.file)} disabled={!ready} aria-label="Зураг татах" className="btn-game-outline flex w-14 items-center justify-center !px-0">
              <Download size={21} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 space-y-7 lg:col-start-2 lg:row-start-1 lg:mt-0">
        <section>
          <h2 className="font-display text-lg font-bold lg:text-xl">{holiday.name}</h2>
          <div className="hide-scrollbar -mx-4 mt-2 flex gap-2.5 overflow-x-auto px-4 py-1.5 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
            {all.map(({ holiday: h }) => (
              <button
                key={h.id}
                ref={(el) => {
                  if (!el || placed.current || h.id !== holiday.id) return;
                  placed.current = true;
                  el.parentElement!.scrollLeft = el.offsetLeft - 80;
                }}
                onClick={() => { buzz(); setChosen(h.id); if (pick !== OWN) setPick(0); }}
                aria-pressed={h.id === holiday.id}
                aria-label={h.name}
                title={h.name}
                className={`press flex aspect-square w-16 flex-shrink-0 items-center justify-center rounded-2xl ring-offset-[3px] lg:w-full ring-offset-background ${h.id === holiday.id ? "ring-[3px] ring-volt" : ""}`}
                style={{ background: `linear-gradient(180deg, ${h.sky.join(", ")})` }}
              >
                <Friend id={h.id} snowman={snowman} className="h-3/4 w-auto" />
              </button>
            ))}
          </div>
        </section>

        <section>
          <label className="block">
            <span className="font-bold">Хэнд</span>
            <input value={to} onChange={(e) => setTo(e.target.value)} maxLength={24} autoComplete="off" placeholder="Нэр эсвэл хочоор нь" className={`mt-2 h-12 ${FIELD}`} />
          </label>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {PEOPLE.map((who) => (
              <button key={who} onClick={() => sendTo(who)} aria-pressed={to === who} className={`${chip} ${to === who ? "bg-volt text-ink" : "bg-secondary"}`}>{who}</button>
            ))}
          </div>
        </section>

        <section>
          <h2 id="wish" className="font-bold">Юу гэж хэлэх вэ?</h2>
          <div role="group" aria-labelledby="wish" className="mt-2 grid gap-2">
            {holiday.wishes.map((wish, i) => (
              <button key={wish} onClick={() => say(i)} aria-pressed={pick === i} className={`press min-h-12 rounded-xl px-4 py-3 text-left text-[15px] font-semibold leading-snug ${pick === i ? "bg-volt text-ink" : "bg-secondary"}`}>{wish}</button>
            ))}
            <textarea
              value={own}
              // An empty field says nothing, so the card keeps a ready sentence
              onChange={(e) => { setOwn(e.target.value); setPick(e.target.value.trim() ? OWN : 0); }}
              onFocus={() => own.trim() && setPick(OWN)}
              rows={3}
              maxLength={140}
              aria-label="Өөрийн үгээр"
              placeholder="Эсвэл өөрийн үгээр бич"
              className={`resize-none py-3 leading-snug ${FIELD} ${pick === OWN ? "!border-volt" : ""}`}
            />
          </div>
        </section>

        <label className="block">
          <span className="font-bold">Хэнээс</span>
          <input value={from} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="off" className={`mt-2 h-12 ${FIELD}`} />
        </label>
        <p className="text-sm leading-snug text-muted-foreground">Бичсэн зүйл чинь зөвхөн энэ төхөөрөмж дээр байна. Залгаад эсвэл очоод хэлбэл бүр ч гоё шүү.</p>
      </div>
    </div>
  );
}

/** A greeting for a holiday: the friend of the day says the words that somebody chose */
export default function GreetingPage() {
  return (
    <>
      <TopBar title="Мэндчилгээ" showBack />
      <Suspense>
        <CardMaker />
      </Suspense>
    </>
  );
}
