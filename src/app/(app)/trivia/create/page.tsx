"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import QuestionFace from "@/components/create/QuestionFace";
import Tips from "@/components/create/Tips";
import TopBar from "@/components/TopBar";
import { toast } from "sonner";

const TILE = ["bg-[#FF4D9A]", "bg-[#3DD6FF]", "bg-[#FFC83D]", "bg-[#B79CFF]"];

const GOOD = [
  "Зөв хариулт нь маргаангүй, шалгаж болдог.",
  "Буруу гурав нь ч бас үнэмшилтэй сонсогдоно.",
  "Богино. Утсан дээр нэг харахад уншина.",
];

export default function CreateTriviaPage() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updateOption(i: number, val: string) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? val : o)));
  }

  async function submit() {
    if (question.trim().length < 5) { toast.error("Асуултаа бичнэ үү"); return; }
    if (options.some((o) => !o.trim())) { toast.error("Дөрвөн хариултаа бөглөөрэй"); return; }
    if (correctIndex === null) { toast.error("Аль нь зөв бэ? Үсгэн дээр нь дар"); return; }

    setSubmitting(true);
    try {
      const res = await fetch("/api/trivia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, options, correctIndex }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Алдаа гарлаа"); return; }
      toast.success("Явлаа! Админ шалгаад хариу өгнө");
      router.push("/trivia/mine");
    } catch {
      toast.error("Сүлжээний алдаа");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <TopBar showBack title="Асуулт зохиох" />

      <div className="mx-auto max-w-xl px-4 py-5 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8 lg:px-8 xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-16">
        <div>
          <label className="block">
            <span className="font-display text-2xl font-extrabold leading-tight">Юу асуух вэ?</span>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Дэлхийн хамгийн хүйтэн нийслэл аль нь вэ?"
              rows={3}
              maxLength={300}
              className="mt-3 w-full resize-none rounded-2xl border border-border bg-secondary px-4 py-3 text-lg font-semibold leading-snug outline-none placeholder:font-normal placeholder:text-muted-foreground focus:border-volt"
            />
          </label>

          <h2 className="mt-6 font-bold">Дөрвөн хариулт</h2>
          <p className="text-sm text-muted-foreground">Зөв хариултынхаа үсгэн дээр дар.</p>
          <div className="mt-3 grid gap-2.5" role="radiogroup" aria-label="Зөв хариулт">
            {options.map((opt, i) => {
              const isCorrect = correctIndex === i;
              const letter = String.fromCharCode(65 + i);
              return (
                <div key={i} className={`flex items-center gap-3 rounded-2xl border-2 bg-secondary p-1.5 ${isCorrect ? "border-volt" : "border-transparent"}`}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isCorrect}
                    onClick={() => setCorrectIndex(i)}
                    className={`press flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl font-display text-xl font-black text-ink ${isCorrect ? "bg-volt" : TILE[i]}`}
                    aria-label={`${letter} зөв`}
                  >
                    {isCorrect ? <Check size={24} strokeWidth={3.4} aria-hidden="true" /> : letter}
                  </button>
                  <input
                    value={opt}
                    onChange={(e) => updateOption(i, e.target.value)}
                    maxLength={120}
                    placeholder={`Хариулт ${letter}`}
                    aria-label={`Хариулт ${letter}`}
                    className="h-12 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none placeholder:text-muted-foreground"
                  />
                </div>
              );
            })}
          </div>

          <p className="mt-6 leading-relaxed text-muted-foreground">Админ батлангуут чамд 10 XP, 5 coin орно. Дараа нь хүн зөв хариулах бүрт дахиад 1 coin.</p>

          <button onClick={submit} disabled={submitting} className="btn-game mt-6 w-full !py-4 text-base">
            {submitting ? "Явуулж байна..." : "Явуулах"}
          </button>
        </div>

        <div className="mt-10 lg:mt-0">
          <div className="space-y-10 lg:sticky lg:top-24">
            {/* The question is drawn while the author types. On a phone it is on the screen already. */}
            <div className="hidden lg:block"><QuestionFace question={question} options={options} correct={correctIndex} /></div>
            <Tips title="Сайн асуулт" tips={GOOD} />
          </div>
        </div>
      </div>
    </>
  );
}
