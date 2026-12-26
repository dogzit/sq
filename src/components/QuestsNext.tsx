"use client";

import QuestCard, { questRank } from "@/components/QuestCard";
import { QuestHand } from "@/components/QuestDeck";
import { useQuests } from "@/lib/swr";

/** What there is to do right now, under a page that has said all it can. The right column of a wide screen then leaves its own list out. */
export default function QuestsNext({ title = "Өнөөдөр хийх", limit = 3, except, className = "" }: { title?: string; limit?: number; /** The quest of this page */ except?: string; className?: string }) {
  const { quests } = useQuests();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const open = (quests as any[]).filter((q) => questRank(q) === 0 && !q.eventId && q.id !== except).slice(0, limit);
  if (open.length === 0) return null;
  return (
    <section data-quests-here className={`text-left ${className}`}>
      <h2 className="mb-3 font-display text-lg font-bold lg:text-xl">{title}</h2>
      <div className="space-y-2.5 lg:hidden">{open.map((q) => <QuestCard key={q.id} quest={q} />)}</div>
      <div className="hidden lg:block"><QuestHand quests={open} /></div>
    </section>
  );
}
