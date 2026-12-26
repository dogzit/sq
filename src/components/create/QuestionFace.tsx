import { Check } from "lucide-react";

export const LETTERS = ["A", "B", "C", "D"];
const TILE = ["bg-neon-pink text-[#22000E]", "bg-neon-blue text-[#00202A]", "bg-neon-gold text-[#241800]", "bg-neon-violet text-[#140A33]"];

/** A question the way the players will see it, drawn while its author types. Only the author sees which answer is right. */
export default function QuestionFace({ question, options, correct }: { question: string; options: string[]; correct: number | null }) {
  return (
    <div className="rounded-[1.75rem] border border-border bg-card p-5">
      <p className="font-display text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{question.trim() || "Асуулт чинь энд гарна"}</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        {LETTERS.map((letter, i) => (
          <span key={letter} className={`flex min-h-24 flex-col justify-between gap-2 rounded-2xl p-3 text-[15px] font-bold leading-snug ${TILE[i]}`}>
            <span className="[overflow-wrap:anywhere]">{options[i].trim() || `Хариулт ${letter}`}</span>
            {correct === i && <Check size={22} strokeWidth={3.4} aria-label="Зөв" />}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The four letters, for a page without questions */
export const LetterTiles = () => (
  <span className="grid grid-cols-2 gap-2.5 lg:gap-3">
    {LETTERS.map((letter, i) => (
      <span key={letter} className={`flex h-16 w-20 items-center justify-center rounded-2xl font-display text-2xl font-black lg:h-20 lg:w-28 lg:rounded-3xl lg:text-3xl ${TILE[i]}`}>{letter}</span>
    ))}
  </span>
);
