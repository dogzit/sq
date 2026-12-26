"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Heart, SlidersHorizontal } from "lucide-react";
import CityScene from "@/components/boss/CityScene";
import CountUp from "@/components/CountUp";
import MediaThumb from "@/components/MediaThumb";
import TopBar from "@/components/TopBar";
import { buzz } from "@/lib/haptics";
import { PETS, type PetKind } from "@/lib/pair-content";
import { useWeather, type PairView } from "@/lib/swr";
import PairAvatars from "./PairAvatars";
import PairDates from "./PairDates";
import PairDistance from "./PairDistance";
import PairSettings from "./PairSettings";
import PairToday from "./PairToday";
import PetArt from "./PetArt";

/** What the animal says. It only ever asks for something small. */
function petWords({ pet, partner }: PairView): string {
  if (pet.asleep) return "Унтаж байна. Хоёулаа ирвэл сэрнэ";
  if (pet.fed.me && pet.fed.partner) return pet.stage === 0 ? "Хагарч эхэллээ!" : "Цадсан! Маргааш уулзъя";
  if (pet.fed.me) return `${partner.displayName} хаана байна?`;
  if (pet.fed.partner) return "Одоо чиний ээлж!";
  return pet.stage === 0 ? "Хоёулаа хариулбал би гарч ирнэ" : "Өнөөдөр юу ярих вэ?";
}

export default function PairHome({ pair, refresh }: { pair: PairView; refresh: () => Promise<unknown> }) {
  const [settings, setSettings] = useState(false);
  const [hops, setHops] = useState(0);
  const { weather } = useWeather();
  const { me, partner, side, pet } = pair;
  const [left, right] = side === "asker" ? [me, partner] : [partner, me];
  const petName = pet.name || PETS.find((p) => p.id === pet.kind)?.name;

  return (
    <div className="relative">
      <TopBar
        title="Хос"
        overlay
        showBack
        rightAction={
          <button onClick={() => setSettings(true)} aria-label="Хосын тохиргоо" className="press flex h-11 w-11 items-center justify-center">
            <SlidersHorizontal size={21} aria-hidden="true" />
          </button>
        }
      />
      <CityScene sky={weather?.sky} tree="phone" wordsLeft className="px-4 pb-5 pt-[5.25rem] text-center lg:mx-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-4 lg:rounded-[2rem] lg:px-6 lg:py-9">
        <div>
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}>
            <PairAvatars left={left} right={right} size={92} link />
          </motion.div>
          <p className="mt-3.5 font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">{left.displayName} ба {right.displayName}</p>
          <button onClick={() => setSettings(true)} className="press mx-auto mt-1 block px-4 [text-shadow:0_3px_18px_rgba(0,0,0,.65)]">
            {pair.days === 0 ? (
              <span className="font-display text-[2.1rem] font-extrabold leading-tight">Өнөөдөр эхэллээ</span>
            ) : (
              <>
                <span className="block font-display text-[4.6rem] font-black leading-[0.95] tnum"><CountUp value={pair.days} /></span>
                <span className="mt-1 block font-display text-lg font-bold">{pair.metOn ? "хоног танилцсанаас хойш" : "хоног хамтдаа"}</span>
              </>
            )}
          </button>
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#0B0A12]/75 px-3.5 py-1.5 text-sm font-semibold">
            <Heart size={15} fill="#FF6BA6" stroke="none" aria-hidden="true" />
            {pair.milestone ? `Өнөөдөр яг ${pair.milestone}!` : `${pair.next.name} хүртэл ${pair.next.left} өдөр`}
          </p>
        </div>

        <div className="mx-auto mt-5 flex max-w-sm items-end gap-1 text-left lg:mt-0">
          <button
            onClick={() => {
              buzz([12, 30, 12]);
              setHops((n) => n + 1);
            }}
            aria-label={`Илэх: ${petName}`}
            className="flex-shrink-0"
          >
            <motion.span key={hops} className="block" animate={hops ? { y: [0, -26, 0, -10, 0], rotate: [0, -5, 4, 0, 0] } : {}} transition={{ duration: 0.65 }}>
              <PetArt kind={pet.kind as PetKind} stage={pet.stage} asleep={pet.asleep} size={132} />
            </motion.span>
          </button>
          <div className="min-w-0 flex-1 pb-3">
            <p className="rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 text-[15px] font-semibold leading-snug text-[#1B1230]">{petWords(pair)}</p>
            {/* The lit windows of the city are behind this */}
            <div className="mt-2 rounded-xl bg-[#0B0A12]/80 px-3 py-2">
              <p className="text-[13px] font-semibold">
                {petName}{pet.next ? `: ${pet.next - pet.days} өдрийн дараа өснө` : ": бүрэн өссөн"}
              </p>
              {pet.next && (
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/15">
                  <motion.div className="h-full rounded-full bg-[#FF6BA6]" initial={{ width: 0 }} animate={{ width: `${Math.max(6, (pet.days / pet.next) * 100)}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
                </div>
              )}
            </div>
          </div>
        </div>
      </CityScene>

      <div className="@container mx-auto max-w-xl space-y-10 px-4 pb-10 pt-7 lg:max-w-none lg:px-8 lg:pt-9">
        <div className="space-y-10 @2xl:grid @2xl:grid-cols-2 @2xl:gap-10 @2xl:space-y-0">
          <div className="min-w-0 space-y-10">
            <PairToday pair={pair} refresh={refresh} />
            <PairDistance pair={pair} refresh={refresh} />
          </div>
          <div className="min-w-0"><PairDates pair={pair} refresh={refresh} /></div>
        </div>

        {pair.photos.length > 0 && (
          <section>
            <h2 className="font-display text-xl font-bold">Дурсамж</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {pair.dates} болзоо. {pair.lastDate === 0 ? "Сүүлийнх нь өнөөдөр" : `Сүүлийнх нь ${pair.lastDate} өдрийн өмнө`}
            </p>
            <ul className="hide-scrollbar -mx-4 mt-3 flex gap-4 overflow-x-auto px-5 pb-4 pt-2 lg:mx-0 lg:flex-wrap lg:gap-6 lg:px-1">
              {pair.photos.map((p, i) => (
                <li key={p.id} className="w-40 flex-shrink-0 bg-[#FBF8F1] p-2 pb-3 text-[#1B1230] shadow-[0_10px_24px_-10px_rgba(0,0,0,.7)]" style={{ rotate: `${[-2.4, 1.6, -1, 2.2][i % 4]}deg` }}>
                  <div className="aspect-square bg-black"><MediaThumb url={p.url} type={p.type} alt={p.title} px={400} /></div>
                  <p className="mt-2 line-clamp-2 text-[13px] font-bold leading-tight">{p.title}</p>
                  <p className="mt-1 text-xs font-medium text-[#5A5268]">{p.mine ? me.displayName : partner.displayName}, {new Date(p.at).getMonth() + 1}/{new Date(p.at).getDate()}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <PairSettings open={settings} onClose={() => setSettings(false)} pair={pair} refresh={refresh} />
    </div>
  );
}
