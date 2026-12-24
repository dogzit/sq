"use client";

import { useState } from "react";
import useSWR from "swr";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { fetchJson } from "@/lib/swr";

const FEELINGS = [
  { v: 1, label: "Огт үгүй" },
  { v: 2, label: "Бага" },
  { v: 3, label: "Дунд" },
  { v: 4, label: "Нэлээд" },
  { v: 5, label: "Маш их" },
];
const HOURS = ["≤1", "2", "3", "4", "5", "6", "7", "8+"];
/** The week in which the question about the phone was skipped */
const SKIPPED = "pulse-screen-skipped";

type Pulse = { week: string; answered: boolean; askScreen: boolean; lastScreen: number | null };
const wasSkipped = (week: string) => {
  try {
    return localStorage.getItem(SKIPPED) === week;
  } catch {
    return false;
  }
};

/** Two questions a week, and every four weeks the hours of the phone. The answers show, only as group averages, whether the app does any good. */
export default function PulseCard() {
  const { data, mutate } = useSWR<Pulse>("/api/pulse", (url: string) => fetchJson(url));
  const [connected, setConnected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [skipped, setSkipped] = useState(false);

  if (!data) return null;
  const step = !data.answered ? (connected === null ? "feeling" : "days") : data.askScreen && !skipped && !wasSkipped(data.week) ? "screen" : null;
  if (!step) return null;

  async function send(body: object, done: () => void) {
    setSaving(true);
    try {
      await fetchJson("/api/pulse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      done();
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Сүлжээний алдаа");
    } finally {
      setSaving(false);
    }
  }

  const thanks = "Баярлалаа! Дараа долоо хоногт дахин асууна";
  const sendDays = (outsideDays: number) => send({ connected, outsideDays }, () => !data.askScreen && toast.success(thanks));
  const sendHours = (hours: number) =>
    send({ screenHours: hours }, () => {
      const before = data.lastScreen;
      if (before === null) toast.success(thanks);
      else if (hours < before) toast.success(`Өдөрт ${before - hours} цаг буцааж авчээ!`, { description: `Өмнө нь ${before} цаг байсан, одоо ${hours}` });
      else toast.success(thanks, { description: `Өмнө нь ${before} цаг байсан, одоо ${hours}` });
    });
  const skip = () => {
    try {
      localStorage.setItem(SKIPPED, data.week);
    } catch {
      // Private mode: it is asked again on the next visit
    }
    setSkipped(true);
  };

  const cell = "press rounded-xl bg-secondary disabled:opacity-50";
  return (
    <section className="game-card overflow-hidden p-5">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.2 }}>
          <h2 className="text-[15px] font-bold leading-snug">
            {step === "feeling"
              ? "Сүүлийн 7 хоногт найз, гэр бүлтэйгээ хэр ойр байсан бэ?"
              : step === "days"
                ? "Сүүлийн 7 хоногийн хэдэн өдөр гадаа гарч хөдөлсөн бэ?"
                : "Утас чинь өдөрт дунджаар хэдэн цаг гэж тоолсон бэ?"}
          </h2>
          {step === "feeling" && (
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {FEELINGS.map(({ v, label }) => (
                <button key={v} onClick={() => setConnected(v)} className={`${cell} flex min-h-16 flex-col items-center justify-end gap-1.5 px-0.5 pb-2 pt-2`}>
                  <span className="w-3 rounded-full bg-volt" style={{ height: 5 + v * 5 }} />
                  <span className="text-[11px] font-semibold leading-tight">{label}</span>
                </button>
              ))}
            </div>
          )}
          {step === "days" && (
            <div className="mt-3 grid grid-cols-8 gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button key={n} disabled={saving} onClick={() => sendDays(n)} className={`${cell} min-h-12 font-display text-base font-bold`}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {step === "screen" && (
            <>
              <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
                iPhone: Settings, Screen Time.
                <br />
                Android: Settings, Digital Wellbeing.
              </p>
              <div className="mt-3 grid grid-cols-8 gap-1.5">
                {HOURS.map((label, i) => (
                  <button key={label} disabled={saving} onClick={() => sendHours(i + 1)} aria-label={`${label} цаг`} className={`${cell} min-h-12 font-display text-base font-bold`}>
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={skip} disabled={saving} className="press -mb-1 mt-1.5 min-h-11 text-[13px] font-semibold text-muted-foreground">
                Мэдэхгүй, алгасах
              </button>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="mt-3 text-xs leading-snug text-muted-foreground">
        Хариултыг чинь нэрээр чинь хэнд ч харуулахгүй. 5 ба түүнээс олон хүний дундажийг л нийтэлнэ.
      </p>
    </section>
  );
}
