"use client";

import type { LucideIcon } from "lucide-react";
import { jump } from "@/lib/jump";
import { useSectionNow } from "@/lib/use-section";

/** On a wide screen the headings of a long page stay beside its text. A phone does not show them here. */
export default function SectionList({ sections, label }: { sections: { id: string; title: string; icon?: LucideIcon }[]; label: string }) {
  const now = useSectionNow(sections.map((s) => s.id));
  return (
    <nav aria-label={label} className="hide-scrollbar sticky top-3 hidden max-h-[calc(100dvh-1.5rem)] self-start overflow-y-auto lg:block">
      <ul className="space-y-0.5">
        {sections.map(({ id, title, icon: Icon }) => {
          const here = id === now;
          return (
            <li key={id}>
              <a href={`#${id}`} onClick={jump} aria-current={here ? "true" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-semibold leading-snug transition-colors ${here ? "bg-secondary text-volt" : "hover:bg-secondary/60"}`}>
                {Icon && <Icon size={20} className={`flex-shrink-0 ${here ? "" : "text-muted-foreground"}`} aria-hidden="true" />} {title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
