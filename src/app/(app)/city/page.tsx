"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";
import confetti from "canvas-confetti";
import { Check } from "lucide-react";
import CityOfLights, { Landmark } from "@/components/city/CityOfLights";
import PrizeTile from "@/components/PrizeTile";
import QuestCard, { questRank, sortQuestsByDoneLast } from "@/components/QuestCard";
import TopBar from "@/components/TopBar";
import { CITY_GOAL, CITY_STEPS, nextCityStep } from "@/lib/city-rules";
import { buzz } from "@/lib/haptics";
import { useCity, useQuests } from "@/lib/swr";

const H2 = "font-display text-xl font-bold leading-tight";
const big = (n: number) => n.toLocaleString("en-US");

/** The lights go on one after the other, from what was shown before up to `total`. */
function useLights(total: number): number {
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const controls = animate(last.current, total, {
      duration: Math.min(2.4, 0.7 + total / 250),
      ease: "easeOut",
      onUpdate: (n) => {
        last.current = n;
        setShown(Math.round(n));
      },
    });
    return () => controls.stop();
  }, [total, reduced]);
  return reduced ? total : shown;
}

function Quests() {
  const { quests, isLoading } = useQuests();
  const kind = (quests as { id: string; pillar: string | null }[]).filter((q) => q.pillar === "KIND");
  const open = sortQuestsByDoneLast(kind.filter((q) => questRank(q) <= 1));
  return (
    <section>
      <h2 className={H2}>Цонх асаах quest</h2>
      {isLoading ? (
        <div className="skeleton-shimmer mt-3 h-32 rounded-2xl" />
      ) : open.length > 0 ? (
        <>
          <p className="mt-0.5 text-sm text-muted-foreground">Батлагдмагц хотод нэг цонх асна</p>
          <div className="mt-3 grid gap-2.5 @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2">
            {open.map((q) => (
              <QuestCard key={q.id} quest={q} />
            ))}
          </div>
        </>
      ) : (
        <p className="mt-1 text-[15px] leading-snug text-muted-foreground">
          {kind.some((q) => questRank(q) === 3) ? "Өнөөдрийнхөө сайн үйлийг хийчихжээ. Маргааш өглөө шинэ нь ирнэ." : "Одоо нээлттэй «Тусал» quest алга. Өглөө бүр 7 цагт шинэ нь ирнэ."}
        </p>
      )}
    </section>
  );
}

const RULES = [
  { title: "Юу цонх асаадаг вэ?", text: "«Тусал» чиглэлийн quest батлагдах бүрд нэг цонх асна. Аль баг, аль улиралд хийсэн нь хамаагүй." },
  { title: "Зураг бол тоо", text: `Хотод яг ${big(CITY_GOAL)} цонх бий. Асаалттай цонх бүр нэг бодит сайн үйл.` },
  { title: "Нэр гарахгүй", text: "Хэн аль цонхыг асаасныг бусад харахгүй. Чиний цонх зөвхөн чамд ногоон харагдана." },
];

export default function CityPage() {
  const { city, isError, mutate } = useCity();
  const total = city?.total ?? 0;
  const mine = city?.mine ?? [];
  const shown = useLights(total);
  const next = nextCityStep(total);

  // Once on this phone, when a landmark was lit since the last visit
  useEffect(() => {
    if (total === 0) return;
    const seen = Number(localStorage.getItem("city-seen") ?? 0);
    localStorage.setItem("city-seen", String(total));
    if (!CITY_STEPS.some((s) => s.at > seen && s.at <= total)) return;
    buzz([20, 40, 60]);
    confetti({ particleCount: 130, spread: 100, origin: { y: 0.3 }, colors: ["#FFD37A", "#C8FF3D", "#FF3D8B"], disableForReducedMotion: true });
  }, [total]);

  return (
    <div className="relative">
      <TopBar overlay showBack title="Гэрэлт хот" />
      <div className="bg-[#080716] text-white lg:mx-8 lg:overflow-hidden lg:rounded-[2rem]">
        <div className="mx-auto max-w-3xl pt-[4.6rem] lg:max-w-none lg:pt-9">
          <div className="relative z-10 px-5 text-center">
            {city && total === 0 ? (
              <>
                <p className="font-display text-[2rem] font-black leading-none">Хот харанхуй байна</p>
                <p className="mx-auto mt-2.5 max-w-[17rem] text-[15px] font-medium leading-snug">Сайн үйл бүр нэг цонх асаана. Эхнийхийг нь чи асаа.</p>
              </>
            ) : (
              <>
                <p className="font-display text-[3.6rem] font-black leading-none tnum" aria-hidden="true">{city ? big(shown) : "\u00A0"}</p>
                <p className="mt-1.5 text-[15px] font-semibold leading-snug">
                  <span className="sr-only">{big(total)} </span>
                  {total >= CITY_GOAL ? "сайн үйл. Хот бүхэлдээ гэрэлтлээ!" : `сайн үйл. Зорилго ${big(CITY_GOAL)}`}
                </p>
              </>
            )}
          </div>
          <CityOfLights
            total={shown}
            mine={mine}
            label={`Шөнийн Улаанбаатар: ${big(CITY_GOAL)} цонхны ${big(Math.min(total, CITY_GOAL))} нь асаалттай`}
            className="-mt-11 block w-full sm:[mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)] lg:[mask-image:none]"
          />
        </div>
      </div>

      <div className="@container mx-auto max-w-2xl space-y-9 px-4 py-7 lg:max-w-none lg:px-8">
        {isError && !city && <p className="text-[15px] text-muted-foreground">Тоог уншиж чадсангүй. Сүлжээгээ шалгаад дахин нээгээрэй.</p>}
        {mine.length > 0 && (
          <p className="flex items-center gap-3 text-[17px] font-bold leading-snug">
            <span className="ml-1 h-[1.65rem] w-5 flex-shrink-0 rounded-[4px] bg-[#C8FF3D] ring-4 ring-[#C8FF3D]/30" aria-hidden="true" />
            {mine.length === 1 ? "Ногоон цонх чинийх" : `Ногоон ${mine.length} цонх чинийх`}
          </p>
        )}

        <Quests />

        <section>
          <h2 className={H2}>Дөрвөн том гэрэл</h2>
          <p className="mt-0.5 text-sm text-muted-foreground tnum">{next ? `Дараагийнх нь: ${next.mn}. ${next.at - total} цонх дутуу` : "Бүгд асаалттай"}</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 @xl:grid-cols-4">
            {CITY_STEPS.map((s) => {
              const lit = total >= s.at;
              return (
                <li key={s.id} className="overflow-hidden rounded-[1.5rem] bg-[#14112B] text-white">
                  <Landmark id={s.id} lit={lit} className="mx-auto mt-4 h-28 w-[82%]" />
                  <div className="relative flex items-center justify-between gap-2 px-3.5 pb-3.5 pt-3">
                    <span className="text-[15px] font-bold leading-tight">{s.mn}</span>
                    {lit ? (
                      <Check size={22} strokeWidth={3.2} className="flex-shrink-0 text-[#C8FF3D]" role="img" aria-label="Асаалттай" />
                    ) : (
                      <span className="flex-shrink-0 font-display text-[15px] font-extrabold tnum">{big(s.at)}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-9 @2xl:grid @2xl:grid-cols-2 @2xl:gap-10 @2xl:space-y-0">
          <section>
            <h2 className={H2}>Шагнал</h2>
            <ul className="mt-3 grid grid-cols-2 gap-3">
              {CITY_STEPS.map(({ at, prize }) =>
                prize ? (
                  <PrizeTile
                    key={at}
                    value={prize.value}
                    how={`${big(at)} цонх асахад, ${prize.need === 1 ? "ганц ч болов цонх" : `${prize.need} цонх`} асаасан хүн бүрд`}
                    purchaseId={city?.owned[prize.value]}
                    onChange={mutate}
                  />
                ) : null,
              )}
            </ul>
            <p className="mt-3 text-center text-[13px] text-muted-foreground">Дэлгүүрт зарахгүй. Зөвхөн сайн үйлээр авна.</p>
          </section>

          <section>
            <h2 className={H2}>Яаж тоолдог вэ?</h2>
            <dl className="mt-3 space-y-4">
              {RULES.map((r) => (
                <div key={r.title}>
                  <dt className="font-bold">{r.title}</dt>
                  <dd className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{r.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
