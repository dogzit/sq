"use client";

import MineList, { type MineItem } from "@/components/create/MineList";
import { LetterTiles } from "@/components/create/QuestionFace";
import QuestsNext from "@/components/QuestsNext";

export default function MyTriviaPage() {
  return (
    <MineList
      title="Миний асуултууд"
      url="/api/trivia/mine"
      createHref="/trivia/create"
      emptyTitle="Чиний мэддэг, бусдын мэддэггүй юм?"
      emptyText="Асуулт зохиогоод явуул. Батлагдвал бүгдийн өдрийн асуултад орно."
      emptyAction="Асуулт зохиох"
      emptyArt={<LetterTiles />}
      toItems={(d) =>
        (d.questions ?? []).map((q: MineItem & { question: string; options: string[]; correctIndex: number; _count: { answers: number } }) => ({
          ...q,
          title: q.question,
          detail: `Зөв хариулт: ${q.options[q.correctIndex]}`,
          extra: q.status === "APPROVED" ? `${q._count.answers} хүн хариулсан` : undefined,
        }))
      }
    >
      <QuestsNext className="mt-6 lg:mt-9" />
    </MineList>
  );
}
