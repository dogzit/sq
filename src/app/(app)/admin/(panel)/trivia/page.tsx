"use client";

import { Check } from "lucide-react";
import ModerationList, { type ModerationItem } from "@/components/admin/ModerationList";

interface PendingTrivia extends ModerationItem {
  question: string;
  options: string[];
  correctIndex: number;
}

export default function AdminTriviaPage() {
  return (
    <ModerationList<PendingTrivia> url="/api/admin/trivia" listKey="questions" rejectExample="Жишээ нь: зөв хариулт нь буруу байна">
      {(q) => (
        <>
          <h2 className="font-display text-lg font-bold leading-snug">{q.question}</h2>
          <ol className="mt-3 space-y-1.5">
            {q.options.map((opt, i) => {
              const right = i === q.correctIndex;
              return (
                <li key={i} className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 ${right ? "bg-volt font-semibold text-ink" : "bg-secondary"}`}>
                  <span className="w-4 font-bold">{String.fromCharCode(65 + i)}</span>
                  <span className="flex-1">{opt}</span>
                  {right && <><Check size={18} strokeWidth={2.8} aria-hidden="true" /><span className="sr-only">Зөв хариулт</span></>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </ModerationList>
  );
}
