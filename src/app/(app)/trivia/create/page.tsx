"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import TopBar from "@/components/TopBar";
import RewardSlider from "@/components/create/RewardSlider";
import { toast } from "sonner";

const TILE = ["bg-[#FF4D9A]", "bg-[#3DD6FF]", "bg-[#FFC83D]", "bg-[#B79CFF]"];

export default function CreateTriviaPage() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [coinReward, setCoinReward] = useState(10);
  const [xpReward, setXpReward] = useState(20);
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
        body: JSON.stringify({ question, options, correctIndex, coinReward, xpReward }),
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

      <div className="mx-auto max-w-xl px-4 py-5">
        <label className="block">
          <span className="font-display text-2xl font-extrabold leading-tight">Юу асуух вэ?</span>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Дэлхийн хамгийн хүйтэн нийслэл аль нь вэ?"
            rows={3}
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
                  placeholder={`Хариулт ${letter}`}
                  aria-label={`Хариулт ${letter}`}
                  className="h-12 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none placeholder:text-muted-foreground"
                />
              </div>
            );
          })}
        </div>

        <div className="mt-7 grid gap-2">
          <RewardSlider kind="coins" value={coinReward} min={1} max={100} onChange={setCoinReward} />
          <RewardSlider kind="xp" value={xpReward} min={1} max={200} onChange={setXpReward} />
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Зөв хариулсан хүн энэ шагналыг авна. Админ шалгасны дараа гарна.</p>

        <button onClick={submit} disabled={submitting} className="btn-game mt-6 w-full !py-4 text-base">
          {submitting ? "Явуулж байна..." : "Явуулах"}
        </button>
      </div>
    </>
  );
}
