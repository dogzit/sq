"use client";

import MineList, { type MineItem } from "@/components/create/MineList";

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
    />
  );
}
