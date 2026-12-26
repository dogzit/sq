"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import Sheet from "@/components/Sheet";
import UserAvatar from "@/components/UserAvatar";
import { deedById } from "@/lib/secret-content";
import type { SecretView } from "@/lib/swr";
import type { Part } from "./act";
import { Parcels } from "./SecretGot";
import { DayPick } from "./SecretStart";

/** Everything is out: what was done for me, who had whom, and once more from the beginning. */
export default function SecretOut({ game, act, busy, myId, mayStart }: Part & Pick<SecretView, "mayStart">) {
  const [again, setAgain] = useState(false);
  const { got, pairs, players, total } = game;
  const person = (id: string) => players.find((p) => p.id === id);
  const nothing = got && got.did.length === 0 && got.parcels.length === 0;

  return (
    <div className="space-y-9 @2xl:grid @2xl:grid-cols-2 @2xl:items-start @2xl:gap-10 @2xl:space-y-0">
      {got && (
        <section>
          <h2 className="font-display text-xl font-bold">Чамд зориулж хийсэн зүйлс</h2>
          {nothing && <p className="mt-1 leading-snug text-muted-foreground">Энэ удаа амжаагүй бололтой. Дараагийн удаа заавал!</p>}
          {got.did.length > 0 && (
            <ul className="mt-3 space-y-3">
              {got.did.map((id) => {
                const deed = deedById(id);
                return deed && <li key={id} className="flex items-center gap-3.5 font-medium leading-snug"><span className="text-[1.8rem] leading-none" aria-hidden="true">{deed.emoji}</span> {deed.did}</li>;
              })}
            </ul>
          )}
          <Parcels game={game} myId={myId} />
          {got.from && !nothing && (
            got.thanked
              ? <p className="mt-5 flex min-h-12 items-center justify-center gap-2 font-bold text-volt"><Check size={20} strokeWidth={3} aria-hidden="true" /> Баярлалаа гэж хэлсэн</p>
              : <button disabled={busy} onClick={() => act({ action: "thanks" })} className="btn-game mt-5 w-full !py-4 text-base">Баярлалаа гэж хэлэх</button>
          )}
        </section>
      )}

      <section className={got ? "" : "@2xl:col-span-2"}>
        <h2 className="font-display text-xl font-bold">Хэн хэнийх байсан бэ?</h2>
        {total > 0 && <p className="mt-1 leading-snug text-muted-foreground tnum">Багаараа {total} сайн зүйл хийжээ.</p>}
        <ul className={`mt-3 grid gap-2.5 ${got ? "" : "@2xl:grid-cols-2"}`}>
          {pairs.map((pair) => {
            const [from, to] = [person(pair.from), person(pair.to)];
            return from && to && (
              <li key={pair.from} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 rounded-2xl bg-secondary px-3.5 py-2.5 text-sm font-bold leading-tight">
                <span className="flex min-w-0 items-center gap-2.5"><UserAvatar user={from} size={38} /> <span className="line-clamp-2 [overflow-wrap:anywhere]">{from.displayName}</span></span>
                <ArrowRight size={18} className="text-neon-gold" aria-label="нууц найз нь байсан:" />
                <span className="flex min-w-0 items-center gap-2.5"><UserAvatar user={to} size={38} /> <span className="line-clamp-2 [overflow-wrap:anywhere]">{to.displayName}</span></span>
              </li>
            );
          })}
        </ul>
        {mayStart && (
          <>
            <button onClick={() => setAgain(true)} className={`btn-game-outline mt-5 w-full ${got ? "" : "@2xl:w-auto"}`}>Дахин тоглох</button>
            <Sheet open={again} onClose={() => setAgain(false)} title="Нууц хэзээ задрах вэ?"><DayPick act={act} busy={busy} /></Sheet>
          </>
        )}
      </section>
    </div>
  );
}
