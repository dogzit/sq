"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, PenLine, Sparkles, Swords } from "lucide-react";
import PillarIcon from "@/components/PillarIcon";
import QuestCard, { questRank, sortQuestsByDoneLast } from "@/components/QuestCard";
import { QuestHand } from "@/components/QuestDeck";
import { SkeletonList } from "@/components/Skeleton";
import TopBar from "@/components/TopBar";
import { eventById } from "@/lib/events";
import { PILLARS, PILLAR_INFO, type Pillar } from "@/lib/pillars";
import { useLobbies, useQuests } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";

/** Cards in two columns where they fit. The last one of an odd number takes the whole row. */
const LIST = "grid gap-2.5 @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2";

export default function QuestsPage() {
  const { quests, isLoading } = useQuests();
  const { lobbies, isLoading: teamsLoading } = useLobbies();
  const inLobby = lobbies.length > 0;
  const wide = useWide();
  const [filter, setFilter] = useState<Pillar | null>(null);

  const list = sortQuestsByDoneLast(filter ? quests.filter((q: any) => q.pillar === filter) : quests);
  const toVote = list.filter((q: any) => (q._count?.submissions ?? 0) > 0);
  const open = list.filter((q: any) => !toVote.includes(q) && questRank(q) === 0);
  const mine = list.filter((q: any) => !toVote.includes(q) && questRank(q) > 0);
  const sections: { title: string; items: any[]; href?: string; cards?: boolean }[] = [
    { title: "Чиний санал хэрэгтэй", items: toVote },
    { title: "Хийх", items: open.filter((q: any) => !q.eventId), cards: wide },
    { title: eventById(open.find((q: any) => q.eventId)?.eventId)?.name ?? "Event", items: open.filter((q: any) => q.eventId), href: "/event", cards: wide },
    { title: "Илгээсэн", items: mine },
  ].filter((s) => s.items.length > 0);
  const write = (
    <Link href="/quests/create" className="press flex h-full items-center gap-3 rounded-[1.25rem] border-2 border-dashed border-border p-4 transition-colors hover:border-volt lg:min-h-24 lg:rounded-[1.75rem] lg:p-5">
      <PenLine size={24} className="flex-shrink-0 text-volt" aria-hidden="true" />
      <span className="flex-1">
        <span className="block text-[15px] font-bold">Өөрөө quest зохио</span>
        <span className="block text-[13px] text-muted-foreground">Админ баталбал бүгд хийнэ, чи шагнал авна</span>
      </span>
      <ChevronRight size={20} className="text-muted-foreground" aria-hidden="true" />
    </Link>
  );
  // On a computer the way to a quest of one's own closes the first row of cards that has room
  const withWrite = sections.find((s) => s.cards)?.title;

  return (
    <>
      <TopBar
        title="Quest"
        rightAction={
          <Link href="/quests/mine" className="press flex h-11 items-center px-2 text-sm font-semibold text-volt">
            Миний зохиосон
          </Link>
        }
      />

      <div className="mx-auto max-w-2xl px-4 py-4 lg:max-w-none lg:px-8">
        <Link href="/quests/for-me" className="press mb-4 flex items-center gap-4 rounded-3xl bg-volt p-4 text-ink">
          <Sparkles size={32} className="flex-shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <span className="block font-display text-lg font-extrabold leading-tight">Яг одоо юу хийх вэ?</span>
            <span className="block text-sm font-medium">Чамд зориулж нэгийг зохиоё</span>
          </span>
          <ChevronRight size={22} aria-hidden="true" />
        </Link>
        <div role="group" aria-label="Чиглэлээр шүүх" className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          <button
            onClick={() => setFilter(null)}
            aria-pressed={filter === null}
            className={`press min-h-11 flex-shrink-0 rounded-xl px-4 text-sm font-bold ${filter === null ? "bg-foreground text-background" : "bg-secondary"}`}
          >
            Бүгд
          </button>
          {PILLARS.map((p) => (
            <button
              key={p}
              data-pillar={p}
              onClick={() => setFilter(filter === p ? null : p)}
              aria-pressed={filter === p}
              className={`press inline-flex min-h-11 flex-shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold ${filter === p ? "pillar-solid" : "bg-secondary"}`}
            >
              <PillarIcon pillar={p} size={17} className={filter === p ? "" : "pillar-text"} /> {PILLAR_INFO[p].mn}
            </button>
          ))}
        </div>

        <div className="@container mt-5 space-y-7">
          {isLoading ? (
            <SkeletonList count={4} />
          ) : sections.length === 0 ? (
            <div className="game-card p-7 text-center">
              <h2 className="font-display text-base font-bold">{filter ? `"${PILLAR_INFO[filter].mn}" quest алга` : "Quest алга байна"}</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">
                {filter ? "Өөр чиглэл сонгож үз." : inLobby ? "Шинэ quest өглөө 7 цагт ирнэ. Тэр болтол өөртөө нэгийг зохиолгоорой." : "Багтай болмогц өдөр бүр шинэ quest ирнэ."}
              </p>
              {filter ? (
                <button onClick={() => setFilter(null)} className="btn-game-outline mt-4">Бүгдийг харах</button>
              ) : (
                <Link href={inLobby ? "/quests/for-me" : "/lobbies"} className="btn-game mt-4">{inLobby ? "Надад нэгийг зохио" : "Багтай болох"}</Link>
              )}
            </div>
          ) : (
            sections.map((s) => (
              <section key={s.title}>
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-base font-bold">
                    {s.title} {!s.href && <span className="text-muted-foreground tnum">{s.items.length}</span>}
                  </h2>
                  {s.href && <Link href={s.href} className="-my-2 py-2 text-sm font-semibold text-volt">Шагнал харах</Link>}
                </div>
                {s.cards ? (
                  <QuestHand quests={s.items}>{s.title === withWrite && write}</QuestHand>
                ) : (
                  <div className={LIST}>
                    <AnimatePresence initial={false} mode="popLayout">
                      {s.items.map((q: any) => (
                        <motion.div
                          key={q.id}
                          layout
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        >
                          <QuestCard quest={q} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            ))
          )}

          {!isLoading && !withWrite && write}

          {sections.length > 0 && !inLobby && !teamsLoading && (
            <Link href="/lobbies" className="game-card flex items-center gap-4 p-4 xl:hidden">
              <Swords size={30} className="flex-shrink-0 text-neon-pink" aria-hidden="true" />
              <span className="flex-1">
                <span className="block text-[15px] font-bold leading-snug">Багтай бол quest олон болно</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">Өдөр бүр багт чинь шинэ quest ирнэ, хийсэн бүр боссыг цохино</span>
              </span>
              <ChevronRight size={20} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          )}
          {!isLoading && sections.length > 0 && <p className="text-[13px] text-muted-foreground">Шинэ quest өглөө бүр 7 цагт ирнэ.</p>}
        </div>
      </div>
    </>
  );
}
