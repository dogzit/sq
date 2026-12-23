"use client";

import ModerationList, { type ModerationItem } from "@/components/admin/ModerationList";
import PillarIcon from "@/components/PillarIcon";
import { DIFFICULTY_MN, PILLAR_INFO, isPillar } from "@/lib/pillars";

interface PendingTemplate extends ModerationItem {
  title: string;
  description: string;
  difficulty: string;
  pillar: string | null;
}

export default function AdminQuestTemplatesPage() {
  return (
    <ModerationList<PendingTemplate> url="/api/admin/quest-templates" listKey="templates" rejectExample="Жишээ нь: ямар зураг явуулахыг нь тодорхой бич">
      {(q) => (
        <>
          <h2 className="font-display text-lg font-bold leading-snug">{q.title}</h2>
          <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{q.description}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {isPillar(q.pillar) && <span data-pillar={q.pillar} className="inline-flex items-center gap-1.5 font-semibold text-[var(--pillar)]"><PillarIcon pillar={q.pillar} size={16} /> {PILLAR_INFO[q.pillar].mn}</span>}
            {DIFFICULTY_MN[q.difficulty]}
          </p>
        </>
      )}
    </ModerationList>
  );
}
