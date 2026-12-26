"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { buzz } from "@/lib/haptics";
import { PARCELS, deedById, parcelById, type Deed } from "@/lib/secret-content";
import type { Part } from "./act";

function DeedRow({ deed, done, busy, onDone }: { deed: Deed; done: boolean; busy: boolean; onDone: () => void }) {
  return (
    <li className="flex items-center gap-3.5 rounded-3xl bg-secondary p-4">
      <span className="text-[2.2rem] leading-none" aria-hidden="true">{deed.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-snug">{deed.title}</span>
        <span className="mt-1 block text-[13.5px] leading-snug text-muted-foreground">{deed.tip}</span>
      </span>
      {done ? (
        <motion.span initial={{ scale: 0, rotate: -50 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 420, damping: 16 }} className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-volt text-ink" role="img" aria-label="Хийсэн">
          <Check size={24} strokeWidth={3.5} aria-hidden="true" />
        </motion.span>
      ) : (
        <button disabled={busy} onClick={onDone} aria-label={`Хийсэн: ${deed.title}`} className="btn-game flex-shrink-0 !px-4 !py-2.5">Хийсэн</button>
      )}
    </li>
  );
}

/** One of the ready parcels a day. Its words are seen before it goes. */
function Send({ give, act, busy }: { give: NonNullable<Part["game"]["give"]> } & Pick<Part, "act" | "busy">) {
  const [picked, setPicked] = useState<string | null>(null);
  const [flying, setFlying] = useState<string | null>(null);
  const last = parcelById(give.sent.at(-1));
  const parcel = parcelById(picked);

  async function send() {
    if (!parcel || !(await act({ action: "parcel", id: parcel.id }))) return;
    buzz([14, 30, 14]);
    setFlying(parcel.emoji);
    setPicked(null);
  }

  return (
    <section className="relative">
      <h2 className="font-display text-xl font-bold">Өнөөдрийн илгээмж</h2>
      {give.sentToday && last ? (
        <div className="mt-3 flex items-center gap-4 rounded-3xl bg-secondary p-4">
          <span className="text-[2.6rem] leading-none" aria-hidden="true">{last.emoji}</span>
          <p className="font-medium leading-snug"><b className="block">{last.name} явсан</b> Маргааш дахин нэгийг сонгоно.</p>
        </div>
      ) : (
        <>
          <ul className="hide-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0 @min-[56rem]:grid-cols-5">
            {PARCELS.filter((p) => !give.sent.includes(p.id)).map((p) => {
              const on = p.id === picked;
              return (
                <li key={p.id} className="flex flex-shrink-0">
                  <button aria-pressed={on} onClick={() => setPicked(on ? null : p.id)} className={`press flex w-[5.6rem] flex-col items-center gap-1.5 rounded-2xl px-1.5 pb-2.5 pt-3 lg:w-full ${on ? "bg-volt text-ink" : "bg-secondary"}`}>
                    <span className="text-[1.9rem] leading-none" aria-hidden="true">{p.emoji}</span>
                    <span className="flex min-h-8 items-center text-center text-xs font-semibold leading-tight">{p.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <AnimatePresence initial={false}>
            {parcel && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                <div className="mt-3 flex items-center gap-3 rounded-3xl bg-secondary p-4">
                  <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug" role="status">«{parcel.words}»</p>
                  <button disabled={busy} onClick={send} className="btn-game flex-shrink-0 !px-5 !py-3">Явуулах</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
      <AnimatePresence>
        {flying && (
          <motion.span
            aria-hidden="true"
            initial={{ y: 30, scale: 0.7, opacity: 1 }}
            animate={{ y: -240, scale: 2.4, rotate: [0, -14, 12, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 1.1, ease: "easeOut" }}
            onAnimationComplete={() => setFlying(null)}
            className="pointer-events-none absolute left-1/2 top-10 z-30 -ml-6 text-5xl"
          >
            {flying}
          </motion.span>
        )}
      </AnimatePresence>
    </section>
  );
}

/** What a secret friend can do today. Nothing here says who it is for: somebody may look over the shoulder. */
export default function SecretGive({ game, act, busy }: Part) {
  const { give } = game;
  if (!give) return null;
  return (
    <>
      <section>
        <h2 className="font-display text-xl font-bold">Чимээгүйхэн хийх гурван зүйл</h2>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">Хийчихээд дараарай. Тэр нэг сайн зүйл болсныг л мэднэ, хэн хийснийг мэдэхгүй.</p>
        <ul className="mt-3 space-y-2.5">
          {give.deeds.map((id) => {
            const deed = deedById(id);
            return deed && <DeedRow key={id} deed={deed} done={give.done.includes(id)} busy={busy} onDone={async () => (await act({ action: "deed", id })) && buzz([14, 30, 14])} />;
          })}
        </ul>
      </section>
      <Send give={give} act={act} busy={busy} />
    </>
  );
}
