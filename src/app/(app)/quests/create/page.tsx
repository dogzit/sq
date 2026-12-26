"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import TopBar from "@/components/TopBar";
import PillarIcon from "@/components/PillarIcon";
import { Difficulty as Bolts } from "@/components/QuestCard";
import { QuestFace } from "@/components/QuestDeck";
import RewardSlider from "@/components/create/RewardSlider";
import Tips from "@/components/create/Tips";
import { DIFFICULTY_MN, PILLARS, PILLAR_IDEA, PILLAR_INFO, isPillar, type Pillar } from "@/lib/pillars";
import { toast } from "sonner";

type Difficulty = "EASY" | "MEDIUM" | "HARD" | "LEGENDARY";

// The server applies the same limits
const CAPS: Record<Difficulty, { xp: number; coins: number }> = {
  EASY: { xp: 40, coins: 15 },
  MEDIUM: { xp: 80, coins: 30 },
  HARD: { xp: 150, coins: 55 },
  LEGENDARY: { xp: 250, coins: 100 },
};

const FIELD = "mt-2 w-full rounded-xl border border-border bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus:border-volt";

const GOOD = [
  "Өнөөдөр, гарт байгаа зүйлээр, мөнгөгүй хийж болно.",
  "Нэг тодорхой үйлдэл, нэг санаанд оромгүй нөхцөлтэй.",
  "Нэг зургаар баталж болно. Юуг авахыг нь бичсэн байна.",
];

function CreateQuest() {
  const router = useRouter();
  const wanted = useSearchParams().get("pillar");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pillar, setPillar] = useState<Pillar>(isPillar(wanted) ? wanted : "MOVE");
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [xpReward, setXpReward] = useState(50);
  const [coinReward, setCoinReward] = useState(15);
  const [submitting, setSubmitting] = useState(false);

  const cap = CAPS[difficulty];

  function pickDifficulty(d: Difficulty) {
    setDifficulty(d);
    setXpReward(Math.min(xpReward, CAPS[d].xp));
    setCoinReward(Math.min(coinReward, CAPS[d].coins));
  }

  async function submit() {
    if (title.trim().length < 4) { toast.error("Нэрээ арай урт бич"); return; }
    if (description.trim().length < 10) { toast.error("Яаж хийхийг нь тайлбарлаарай"); return; }

    setSubmitting(true);
    try {
      const res = await fetch("/api/quests/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, difficulty, pillar, xpReward, coinReward }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Алдаа гарлаа"); return; }
      toast.success("Явлаа! Админ шалгаад хариу өгнө");
      router.push("/quests/mine");
    } catch {
      toast.error("Сүлжээний алдаа");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-5 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8 lg:px-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-16">
      <div className="lg:order-2">
        <div className="lg:sticky lg:top-24">
          {/* The card is drawn while the author types */}
          <div className="mx-auto h-[19rem] max-w-[19rem] -rotate-2">
            <QuestFace
              quest={{ title: title.trim() || "Quest-ийн нэр", description: description.trim() || "Юу хийх, ямар зургаар батлахыг бич.", difficulty, pillar, xpReward, coinReward }}
            />
          </div>
          <div className="mt-10 hidden lg:block"><Tips title="Сайн quest" tips={GOOD} /></div>
        </div>
      </div>

      <div>
        <fieldset className="mt-8 lg:mt-0">
          <legend className="font-bold">Аль талын quest вэ?</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {PILLARS.map((p) => (
              <button
                key={p}
                type="button"
                data-pillar={p}
                onClick={() => setPillar(p)}
                aria-pressed={pillar === p}
                className={`press flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] font-bold ${pillar === p ? "pillar-solid" : "bg-secondary"}`}
              >
                <PillarIcon pillar={p} size={22} /> {PILLAR_INFO[p].mn}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{PILLAR_INFO[pillar].hintMn}. Санаа олох асуулт:</p>
          <p className="mt-0.5 font-semibold leading-snug">{PILLAR_IDEA[pillar]}</p>
        </fieldset>

        <label className="mt-6 block">
          <span className="font-bold">Нэр</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Хөршдөө цай аягалж өг" maxLength={80} className={`h-12 ${FIELD}`} />
        </label>

        <label className="mt-5 block">
          <span className="flex items-baseline justify-between font-bold">
            Яаж хийх вэ? <span className="text-sm font-medium text-muted-foreground tnum">{description.length}/500</span>
          </span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Алхмыг нь бич. Ямар зураг илгээвэл батлагдахыг нь хэл."
            rows={4}
            maxLength={500}
            className={`resize-none py-3 leading-relaxed ${FIELD}`}
          />
        </label>

        <fieldset className="mt-5">
          <legend className="font-bold">Хэр хэцүү вэ?</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(Object.keys(CAPS) as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pickDifficulty(d)}
                aria-pressed={difficulty === d}
                className={`press flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold ${difficulty === d ? "bg-volt text-ink" : "bg-secondary"}`}
              >
                <Bolts level={d} size={13} /> {DIFFICULTY_MN[d]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 grid gap-2">
          <RewardSlider kind="xp" value={xpReward} min={5} max={cap.xp} onChange={setXpReward} />
          <RewardSlider kind="coins" value={coinReward} min={0} max={cap.coins} onChange={setCoinReward} />
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Админ шалгасны дараа бүгдэд харагдана. Батлагдвал зохиогч нь яг энэ шагналыг авна.</p>

        <button onClick={submit} disabled={submitting} className="btn-game mt-6 w-full !py-4 text-base">
          {submitting ? "Явуулж байна..." : "Явуулах"}
        </button>
        <div className="mt-10 lg:hidden"><Tips title="Сайн quest" tips={GOOD} /></div>
      </div>
    </div>
  );
}

export default function CreateQuestPage() {
  return (
    <>
      <TopBar showBack title="Quest зохиох" />
      <Suspense>
        <CreateQuest />
      </Suspense>
    </>
  );
}
