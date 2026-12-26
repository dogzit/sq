"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Lock, Send } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import { STICKERS, stickerById } from "@/lib/pair-content";
import type { PairView } from "@/lib/swr";
import type { Person } from "./PairAvatars";
import { sendPair } from "./send";

function Said({ who, mine, children }: { who: Person; mine?: boolean; children: React.ReactNode }) {
  return (
    <motion.li initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className={`flex items-end gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
      <UserAvatar user={who} size={36} linkToProfile={false} />
      <p className={`max-w-[78%] whitespace-pre-line break-words rounded-3xl px-4 py-2.5 text-[15px] leading-snug ${mine ? "rounded-br-md bg-neon-pink text-[#22000E]" : "rounded-bl-md bg-secondary"}`}>{children}</p>
    </motion.li>
  );
}

/** One question a day, a small sign and a note. Whatever is sent also feeds the pet. */
export default function PairToday({ pair, refresh }: { pair: PairView; refresh: () => Promise<unknown> }) {
  const [answer, setAnswer] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [flying, setFlying] = useState<{ emoji: string; key: number } | null>(null);
  const [older, setOlder] = useState(false);
  const { today, me, partner, memories } = pair;

  async function send(body: object, after: () => void) {
    setBusy(true);
    if (await sendPair("/today", "POST", body)) {
      buzz([14, 30, 14]);
      after();
      await refresh();
    }
    setBusy(false);
  }
  const got = stickerById(today.sticker.theirs);
  const sent = stickerById(today.sticker.mine);

  return (
    <>
      <section>
        <h2 className="font-display text-[1.45rem] font-extrabold leading-[1.2] [text-wrap:balance]">{today.question}</h2>
        {today.mine ? (
          <ul className="mt-4 space-y-3">
            <Said who={me} mine>{today.mine}</Said>
            {today.theirs ? <Said who={partner}>{today.theirs}</Said> : <li className="pl-1 text-sm text-muted-foreground">{partner.displayName} хараахан хариулаагүй. Хариулмагц энд гарна.</li>}
          </ul>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); send({ answer }, () => setAnswer("")); }} className="mt-4">
            {today.theyAnswered && (
              <p className="mb-3 flex items-center gap-2 font-semibold text-neon-pink"><Lock size={17} aria-hidden="true" /> {partner.displayName} хариулсан. Чи хариулбал нээгдэнэ</p>
            )}
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              maxLength={200}
              rows={2}
              required
              aria-label="Чиний хариулт"
              placeholder="Үнэнээ хэлээрэй"
              className="w-full resize-none rounded-2xl border border-border bg-secondary px-4 py-3 text-base leading-snug placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-pink"
            />
            <button disabled={busy || !answer.trim()} className="btn-game btn-pink mt-2.5 w-full">Хариулах</button>
          </form>
        )}
        {memories.length > 0 && (
          <div className="mt-4">
            <button onClick={() => setOlder(!older)} aria-expanded={older} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              Өмнөх хариултууд <ChevronDown size={18} className={`transition-transform ${older ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {older && (
              <ul className="space-y-5 pt-2">
                {memories.map((m) => (
                  <li key={m.day}>
                    <h3 className="font-bold leading-snug">{m.question}</h3>
                    <p className="mt-1 text-[15px] leading-snug"><span className="font-semibold text-neon-pink">Чи:</span> {m.mine}</p>
                    <p className="mt-0.5 text-[15px] leading-snug"><span className="font-semibold text-neon-pink">{partner.displayName}:</span> {m.theirs}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="relative">
        <h2 className="font-display text-xl font-bold">Жижигхэн дохио</h2>
        {(got || today.note.theirs) && (
          <div className="mt-3 flex items-center gap-3.5 rounded-3xl bg-secondary p-4">
            {got && <motion.span key={got.id} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 12 }} className="text-[2.9rem] leading-none">{got.emoji}</motion.span>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-neon-pink">{partner.displayName}</p>
              <p className="break-words font-medium leading-snug">{today.note.theirs ?? got?.label}</p>
            </div>
          </div>
        )}
        <ul className="hide-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0">
          {STICKERS.map((s) => (
            <li key={s.id} className="flex flex-shrink-0">
              <button
                disabled={busy}
                aria-pressed={sent?.id === s.id}
                onClick={() => {
                  setFlying({ emoji: s.emoji, key: Date.now() });
                  send({ sticker: s.id }, () => {});
                }}
                className={`press flex w-[5.6rem] flex-col items-center lg:w-full gap-1.5 rounded-2xl bg-secondary px-1.5 pb-2.5 pt-3 ${sent?.id === s.id ? "outline outline-2 -outline-offset-2 outline-neon-pink" : ""}`}
              >
                <span className="text-[1.9rem] leading-none">{s.emoji}</span>
                <span className="flex min-h-8 items-center text-center text-xs font-semibold leading-tight"><span className="min-w-0">{s.label}</span></span>
              </button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); send({ note }, () => setNote("")); }} className="mt-3 flex gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
            required
            aria-label={`Зурвас: ${partner.displayName}`}
            placeholder={today.note.mine ? `Чи: ${today.note.mine}` : "Өнөөдрийн зурвасаа бич"}
            className="h-13 min-w-0 flex-1 rounded-2xl border border-border bg-secondary px-4 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-pink"
          />
          <button disabled={busy || !note.trim()} aria-label="Илгээх" className="press flex h-13 w-13 flex-shrink-0 items-center justify-center rounded-2xl bg-neon-pink text-[#22000E] disabled:opacity-40"><Send size={21} aria-hidden="true" /></button>
        </form>
        <AnimatePresence>
          {flying && (
            <motion.span
              key={flying.key}
              aria-hidden="true"
              initial={{ y: 40, scale: 0.6, opacity: 1 }}
              animate={{ y: -230, scale: 2.6, rotate: [0, -14, 12, 0], opacity: [1, 1, 0] }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              onAnimationComplete={() => setFlying(null)}
              className="pointer-events-none absolute left-1/2 top-10 z-50 -ml-6 text-5xl"
            >
              {flying.emoji}
            </motion.span>
          )}
        </AnimatePresence>
      </section>
    </>
  );
}
