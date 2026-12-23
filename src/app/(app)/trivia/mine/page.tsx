"use client";

import MineList, { type MineItem } from "@/components/create/MineList";

export default function MyTriviaPage() {
  return (
    <MineList
      title="Миний асуултууд"
      url="/api/trivia/mine"
      createHref="/trivia/create"
      emptyTitle="Чиний мэддэг, бусдын мэддэггүй юм?"
      emptyText="Асуулт зохиогоод явуул. Батлагдвал бүгдийн өдрийн асуултад орно."
      emptyAction="Асуулт зохиох"
      toItems={(d) =>
        (d.questions ?? []).map((q: MineItem & { question: string; options: string[]; correctIndex: number; _count: { answers: number } }) => ({
          ...q,
          title: q.question,
          detail: `Зөв хариулт: ${q.options[q.correctIndex]}`,
          extra: q.status === "APPROVED" ? `${q._count.answers} хүн хариулсан` : undefined,
        }))
      }
    />
  );
}
