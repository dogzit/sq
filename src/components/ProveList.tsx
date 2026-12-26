"use client";

import Link from "next/link";
import { Camera } from "lucide-react";
import PillarIcon from "@/components/PillarIcon";
import { splitLeadingEmoji } from "@/components/QuestCard";
import { pillarOf } from "@/lib/pillars";
import { useQuests } from "@/lib/swr";

/** The quests that still wait for a photo. A tap leads straight to the form. */
export default function ProveList({ onPick, limit = 4 }: { onPick: () => void; limit?: number }) {
  const { quests } = useQuests();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const open = quests.filter((q: any) => !q.submissions?.length).slice(0, limit);
  if (open.length === 0) return <p className="mt-2 text-sm text-muted-foreground">Батлах quest алга. Шинийг нь Quest хуудаснаас сонго.</p>;
  return (
    <ul className="mt-3 space-y-2">
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {open.map((q: any) => {
        const pillar = pillarOf(q);
        return (
          <li key={q.id}>
            <Link
              href={`/quests/${q.id}#submit`}
              onClick={onPick}
              data-pillar={pillar}
              className="press flex min-h-14 items-center gap-3 rounded-2xl bg-secondary px-3 py-2.5"
            >
              <span className="pillar-solid flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl">
                <PillarIcon pillar={pillar} size={18} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{splitLeadingEmoji(q.title).rest || q.title}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-volt">
                <Camera size={17} aria-hidden="true" /> Батлах
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
