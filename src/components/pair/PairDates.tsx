"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Heart, MapPin, Navigation, RotateCcw, Timer, X } from "lucide-react";
import { toast } from "sonner";
import PillarIcon from "@/components/PillarIcon";
import { formatTimeLeft, splitLeadingEmoji } from "@/components/QuestCard";
import { SwipeCard } from "@/components/QuestDeck";
import { buzz } from "@/lib/haptics";
import { ideaById, kmText, placeOf, type DateIdea } from "@/lib/pair-content";
import type { PairView } from "@/lib/swr";
import PairAvatars from "./PairAvatars";
import { sendPair } from "./send";
import { findMe, type Spot } from "./where";

/** `near`: both live where the places are */
export function IdeaFace({ idea, here, near }: { idea: DateIdea; here: Spot | null; near: boolean }) {
  const { emoji, rest } = splitLeadingEmoji(idea.title);
  const place = near ? placeOf(idea, here) : null;
  return (
    <div data-pillar={idea.pillar} className="pillar-solid relative flex h-full flex-col overflow-hidden rounded-[1.75rem] p-5">
      <PillarIcon pillar={idea.pillar} size={210} strokeWidth={1.4} className="absolute -bottom-10 -right-10 opacity-[0.13]" />
      <span className="text-[3.7rem] leading-none">{emoji}</span>
      <h3 className="mt-4 font-display text-[1.4rem] font-extrabold leading-[1.15] [text-wrap:balance]">{rest}</h3>
      <p className="mt-2 text-[15px] font-medium leading-snug">{idea.description}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-sm font-bold">
        <span className="inline-flex items-center gap-1 tnum"><Timer size={16} aria-hidden="true" /> {idea.minutes} мин</span>
        {place && <span className="inline-flex items-center gap-1"><MapPin size={16} aria-hidden="true" /> {place.name}{place.km !== null && `, ${kmText(place.km)}`}</span>}
      </div>
    </div>
  );
}

const VERDICT = { PENDING: "зураг хүлээгдэж байна", APPROVED: "батлагдсан", REJECTED: "татгалзсан" } as const;

export default function PairDates({ pair, refresh }: { pair: PairView; refresh: () => Promise<unknown> }) {
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const [match, setMatch] = useState<DateIdea | null>(null);
  const [here, setHere] = useState<Spot | null>(null);
  const [busy, setBusy] = useState(false);
  const { me, partner, side, date } = pair;

  // Somebody who allowed the position before gets the distances without another question
  useEffect(() => {
    navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "granted") findMe().then(setHere, () => {}); }, () => {});
  }, []);

  const deck = pair.deck.filter((id) => !gone.includes(id)).map((id) => ideaById(id)!);
  const [top, ...next] = deck;
  const liked = pair.liked.map((id) => ideaById(id)!);

  async function swipe(idea: DateIdea, yes: boolean) {
    buzz(yes ? 18 : 8);
    setRight(yes);
    setGone((g) => [...g, idea.id]);
    const r = await sendPair<{ match: boolean }>("/swipe", "POST", { ideaId: idea.id, liked: yes });
    if (!r) return setGone((g) => g.filter((id) => id !== idea.id));
    if (r.match) {
      buzz([30, 50, 30, 50, 90]);
      setMatch(idea);
      refresh();
    }
  }

  async function plan(idea: DateIdea) {
    setBusy(true);
    const r = await sendPair<{ questId: string }>("/date", "POST", { ideaId: idea.id });
    if (r) {
      buzz([20, 40, 30]);
      await refresh();
      router.push(`/quests/${r.questId}`);
    }
    setBusy(false);
    setMatch(null);
  }

  async function again() {
    if (await sendPair("/swipe", "DELETE")) {
      setGone([]);
      refresh();
    }
  }

  const idea = date && ideaById(date.ideaId);
  const place = idea && pair.capital ? placeOf(idea, here) : null;
  return (
    <section>
      <h2 className="font-display text-xl font-bold">{date ? "Товлосон болзоо" : "Дараагийн болзоо"}</h2>

      {date && idea && (
        <div data-pillar={idea.pillar} className="pillar-solid relative mt-3 overflow-hidden rounded-[1.75rem] p-5">
          <Link href={`/quests/${date.id}`} className="block">
            <span className="flex items-start justify-between gap-3">
              <span className="text-[3.2rem] leading-none">{splitLeadingEmoji(date.title).emoji}</span>
              <span className="inline-flex items-center gap-1 text-sm font-bold tnum">{formatTimeLeft(date.expiresAt)} <ChevronRight size={18} aria-hidden="true" /></span>
            </span>
            <span className="mt-3 block font-display text-[1.45rem] font-extrabold leading-tight">{splitLeadingEmoji(date.title).rest}</span>
            <span className="mt-1.5 block text-[15px] font-medium leading-snug">{idea.description}</span>
          </Link>
          {place && (
            <a href={place.map} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-bold underline underline-offset-4"><MapPin size={18} aria-hidden="true" /> {place.name}{place.km !== null && `, ${kmText(place.km)}`}</a>
          )}
          <p className="mt-2 text-sm font-semibold">
            {date.mine || date.theirs
              ? [date.mine && `Чи: ${VERDICT[date.mine]}`, date.theirs && `${partner.displayName}: ${VERDICT[date.theirs]}`].filter(Boolean).join(". ")
              : "Хийчихээд тус бүр нэг зураг илгээнэ. Нөгөөх чинь батална."}
          </p>
        </div>
      )}

      {liked.length > 0 && (
        <div className="mt-3">
          <p className="text-sm text-muted-foreground">{date ? "Хоёуланд чинь таалагдсан бусад санаа" : "Хоёуланд чинь таалагдсан. Нэгийг нь сонго"}</p>
          <ul className="mt-1">
            {liked.map((i) => {
              const { emoji, rest } = splitLeadingEmoji(i.title);
              return (
                <li key={i.id} className="flex items-center gap-3 border-b border-border py-2.5 last:border-0">
                  <span className="text-3xl leading-none">{emoji}</span>
                  <span className="min-w-0 flex-1 font-semibold leading-snug">{rest}</span>
                  {pair.canStart && <button disabled={busy} onClick={() => plan(i)} className={`${date ? "btn-game-outline" : "btn-game"} min-h-11 !px-4 !py-2.5`}>Товлох</button>}
                </li>
              );
            })}
          </ul>
          {!pair.canStart && <p className="mt-1 text-[13px] text-muted-foreground">Өнөөдрийн болзоогоо сонгочихсон. Маргааш дахин товлоно.</p>}
        </div>
      )}

      {top ? (
        <div className="mt-4">
          <p className="mb-3 text-sm text-muted-foreground">Таалагдвал баруун тийш шудар. {partner.displayName} бас тэгвэл энд гарч ирнэ.</p>
          <div className="relative h-[19rem]">
            {next.slice(0, 2).reverse().map((i, k, all) => {
              const depth = all.length - k;
              return (
                <div key={i.id} aria-hidden="true" className="absolute inset-0 origin-bottom" style={{ transform: `translateY(${depth * 0.7}rem) scale(${1 - depth * 0.06})`, opacity: depth === 1 ? 0.75 : 0.45 }}>
                  <IdeaFace idea={i} here={here} near={pair.capital} />
                </div>
              );
            })}
            <AnimatePresence initial={false} custom={right}>
              <SwipeCard key={top.id} yes="ТЭГЬЕ" no="ҮГҮЙ" picked={right} onThrow={() => swipe(top, false)} onPick={() => swipe(top, true)}>
                <IdeaFace idea={top} here={here} near={pair.capital} />
              </SwipeCard>
            </AnimatePresence>
          </div>
          <div className="mt-10 flex items-center justify-center gap-6">
            <button onClick={() => swipe(top, false)} aria-label="Алгасах" className="press flex h-16 w-16 items-center justify-center rounded-full bg-secondary"><X size={28} strokeWidth={2.8} aria-hidden="true" /></button>
            <button onClick={() => swipe(top, true)} aria-label="Таалагдлаа" className="press flex h-[4.6rem] w-[4.6rem] items-center justify-center rounded-full bg-neon-pink text-[#22000E]"><Heart size={34} fill="currentColor" aria-hidden="true" /></button>
          </div>
          {!here && (
            <button onClick={() => findMe().then(setHere, (e: Error) => toast.error(e.message))} className="mx-auto mt-3 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <Navigation size={16} aria-hidden="true" /> Газрууд надаас хэр хол вэ?
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-3xl bg-secondary p-5 text-center">
          <p className="text-muted-foreground">Бүх санааг үзчихлээ.</p>
          {pair.passed + gone.length > 0 && <button onClick={again} className="btn-game-outline mt-3 inline-flex items-center gap-2"><RotateCcw size={17} aria-hidden="true" /> Алгасснаа дахин үзэх</button>}
        </div>
      )}

      <AnimatePresence>
        {match && (
          <motion.div role="dialog" aria-modal="true" aria-label="Санаа нийллээ" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[110] flex flex-col items-center justify-center overflow-hidden bg-[#2A0A1E]/95 px-6 text-center text-white">
            {Array.from({ length: 14 }, (_, i) => (
              <motion.span key={i} aria-hidden="true" className="absolute bottom-0 text-[#FF6BA6]" style={{ left: `${(i * 37) % 100}%` }} initial={{ y: 60, opacity: 0 }} animate={{ y: "-105dvh", opacity: [0, 1, 1, 0], rotate: i % 2 ? 24 : -24 }} transition={{ duration: 3 + (i % 4) * 0.7, delay: (i % 7) * 0.22, repeat: Infinity }}>
                <Heart size={16 + (i % 4) * 9} fill="currentColor" stroke="none" />
              </motion.span>
            ))}
            <motion.div className="relative" initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.15, 1] }} transition={{ duration: 0.55 }}>
              <PairAvatars left={side === "asker" ? me : partner} right={side === "asker" ? partner : me} size={116} />
            </motion.div>
            <h2 className="relative mt-7 font-display text-[2.3rem] font-black leading-none">Санаа нийллээ!</h2>
            <p className="relative mt-3 max-w-xs text-lg font-semibold leading-snug">{match.title}</p>
            <div className="relative mt-8 w-full max-w-xs space-y-3">
              {pair.canStart && <button disabled={busy} autoFocus onClick={() => plan(match)} className="btn-game w-full">Энэ болзоог товлох</button>}
              <button onClick={() => setMatch(null)} className="min-h-12 w-full font-semibold">{pair.canStart ? "Дараа" : "Гоё!"}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
