"use client";

import Link from "next/link";
import MineList, { type MineItem } from "@/components/create/MineList";
import PillarIcon from "@/components/PillarIcon";
import { PILLARS, PILLAR_IDEA, PILLAR_INFO } from "@/lib/pillars";

/** Five questions, and every answer to one of them is a quest */
const Ideas = () => (
  <section className="mt-6 lg:mt-9">
    <h2 className="font-display text-xl font-bold">Санаа олох таван асуулт</h2>
    <ul className="mt-3 grid gap-2.5 @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2">
      {PILLARS.map((p) => (
        <li key={p} data-pillar={p}>
          <Link href={`/quests/create?pillar=${p}`} className="press pillar-solid flex h-full items-center gap-4 rounded-[1.5rem] p-4 lg:p-5">
            <PillarIcon pillar={p} strokeWidth={1.9} className="size-9 flex-shrink-0 lg:size-11" />
            <span>
              <span className="block text-[13px] font-bold">{PILLAR_INFO[p].mn}</span>
              <span className="mt-0.5 block font-display text-[17px] font-bold leading-tight">{PILLAR_IDEA[p]}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

export default function MyQuestsPage() {
  return (
    <MineList
      title="Миний зохиосон"
      url="/api/quests/templates/mine"
      createHref="/quests/create"
      emptyTitle="Найзуудаа юу хийлгэх вэ?"
      emptyText="Quest зохиогоод явуул. Батлагдвал бүх хүний гарт очно, чи өөрөө шагналаа авна."
      emptyAction="Quest зохиох"
      toItems={(d) =>
        (d.templates ?? []).map((t: MineItem & { description: string; approvedQuestId: string | null }) => ({
          ...t,
          detail: t.description,
          link: t.status === "APPROVED" && t.approvedQuestId ? { href: `/quests/${t.approvedQuestId}`, label: "Quest-ийг үзэх" } : undefined,
        }))
      }
    >
      <Ideas />
    </MineList>
  );
}
