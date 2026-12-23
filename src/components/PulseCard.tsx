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

/** Two questions a week. The answers show, only as group averages, whether the app does any good. */
export default function PulseCard() {
  const { data, mutate } = useSWR<{ answered: boolean }>("/api/pulse", (url: string) => fetchJson(url));
  const [connected, setConnected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  if (!data || data.answered) return null;

  async function send(outsideDays: number) {
    setSaving(true);
    try {
      await fetchJson("/api/pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connected, outsideDays }),
      });
      toast.success("Баярлалаа! Дараа долоо хоногт дахин асууна");
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Сүлжээний алдаа");
      setSaving(false);
    }
  }

  return (
    <section className="game-card overflow-hidden p-5">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={connected === null ? "q1" : "q2"}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.2 }}
        >
          <h2 className="text-[15px] font-bold leading-snug">
            {connected === null
              ? "Сүүлийн 7 хоногт найз, гэр бүлтэйгээ хэр ойр байсан бэ?"
              : "Сүүлийн 7 хоногийн хэдэн өдөр гадаа гарч хөдөлсөн бэ?"}
          </h2>
          {connected === null ? (
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {FEELINGS.map(({ v, label }) => (
                <button key={v} onClick={() => setConnected(v)} className="press flex min-h-16 flex-col items-center justify-end gap-1.5 rounded-xl bg-secondary px-0.5 pb-2 pt-2">
                  <span className="w-3 rounded-full bg-volt" style={{ height: 5 + v * 5 }} />
                  <span className="text-[11px] font-semibold leading-tight">{label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-8 gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button key={n} disabled={saving} onClick={() => send(n)} className="press min-h-12 rounded-xl bg-secondary font-display text-base font-bold disabled:opacity-50">
                  {n}
                </button>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="mt-3 text-xs leading-snug text-muted-foreground">
        Хариулт чинь нэргүй. 5-аас олон хүний дундажийг л нийтэлнэ.
      </p>
    </section>
  );
}
