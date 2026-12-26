"use client";

import { motion } from "framer-motion";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import { parcelById } from "@/lib/secret-content";
import { markSeen, useSeen } from "@/lib/secret-seen";
import type { Part } from "./act";
import GiftBox from "./GiftBox";

/** The parcels that came. Each one waits in its box until somebody presses it. */
export function Parcels({ game, myId }: Pick<Part, "game" | "myId">) {
  const parcels = game.got?.parcels ?? [];
  // More may be opened than there are: another device, or a new game with an old number
  const opened = Math.min(useSeen(game.id, myId).parcels, parcels.length);
  const waiting = parcels.length - opened;
  return (
    <>
      {waiting > 0 && (
        <button
          onClick={() => {
            buzz([10, 40, 20]);
            markSeen(game.id, myId, { parcels: opened + 1 });
          }}
          className="press mt-3 flex w-full items-center gap-4 rounded-3xl bg-neon-gold p-4 pr-5 text-left text-[#241800]"
        >
          <GiftBox className="w-[4.5rem] flex-shrink-0" />
          <span className="flex-1 font-display text-lg font-extrabold leading-tight">{waiting === 1 ? "Нэг илгээмж чамайг хүлээж байна" : `${waiting} илгээмж чамайг хүлээж байна`}</span>
          <span className="rounded-xl bg-[#241800] px-3.5 py-2 text-sm font-bold text-[#FFC83D]">Нээх</span>
        </button>
      )}
      {opened > 0 && (
        <ul className="mt-3 grid gap-2.5 @2xl:grid-cols-1">
          {parcels.slice(0, opened).reverse().map((id) => {
            const parcel = parcelById(id);
            return parcel && (
              <motion.li key={id} layout initial={{ opacity: 0, scale: 0.7, y: -20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 320, damping: 20 }} className="flex items-center gap-4 rounded-3xl bg-secondary px-4 py-3.5">
                <span className="text-[2.2rem] leading-none" aria-hidden="true">{parcel.emoji}</span>
                <p className="leading-snug"><b className="block font-bold">{parcel.name}</b><span className="text-[15px] text-muted-foreground">{parcel.words}</span></p>
              </motion.li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** What came from the secret friend, and who it may be */
export default function SecretGot({ game, act, busy, myId }: Part) {
  const { got } = game;
  if (!got) return null;
  const others = game.players.filter((p) => p.id !== myId);
  const nothing = got.deeds === 0 && got.parcels.length === 0;
  return (
    <>
      {/* On a phone this is what somebody comes for, once there is something */}
      <section className={nothing ? "" : "order-first"}>
        <h2 className="font-display text-xl font-bold">Чамд ирсэн</h2>
        {got.deeds > 0 && <p className="mt-1 leading-snug">Нууц найз чинь чамд {got.deeds} сайн зүйл хийсэн. Анзаарсан уу?</p>}
        {nothing && <p className="mt-1 leading-snug text-muted-foreground">Одоохондоо юу ч ирээгүй. Нууц найз чинь төлөвлөж байгаа байх.</p>}
        <Parcels game={game} myId={myId} />
      </section>

      <section>
        <h2 className="font-display text-xl font-bold">Чиний нууц найз хэн бэ?</h2>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">Таамгаа хэдэн ч удаа сольж болно. Хэн ч харахгүй.</p>
        <div role="radiogroup" aria-label="Чиний таамаг" className="hide-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0">
          {others.map((p) => {
            const on = p.id === got.guessId;
            return (
              <button key={p.id} role="radio" aria-checked={on} disabled={busy} onClick={() => !on && act({ action: "guess", id: p.id })} className={`press flex w-[5.6rem] flex-shrink-0 flex-col items-center gap-2 rounded-2xl px-1.5 pb-2.5 pt-3.5 lg:w-full ${on ? "bg-volt text-ink" : "bg-secondary"}`}>
                <UserAvatar user={p} size={48} linkToProfile={false} />
                <span className="line-clamp-2 flex min-h-8 items-center text-center text-xs font-bold leading-tight [overflow-wrap:anywhere]">{p.displayName}</span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
