"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { Clock, Crown, Swords } from "lucide-react";
import CityScene from "@/components/boss/CityScene";
import HpBar from "@/components/boss/HpBar";
import FourBosses from "@/components/contest/FourBosses";
import PrizeTile from "@/components/PrizeTile";
import Soon from "@/components/Soon";
import TopBar from "@/components/TopBar";
import type { ContestView } from "@/lib/contest";
import { contestDays, healthOfFour, HIT, HITS_FOR_PRIZE, PRIZES, showScore, SMALL_CLASS } from "@/lib/contest-rules";
import { eventWhen } from "@/lib/events";
import { FEATURES } from "@/lib/features";
import { buzz } from "@/lib/haptics";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { useContest } from "@/lib/swr";

const WEEKDAYS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];
const H2 = "font-display text-xl font-bold leading-tight";
const PLACE: Record<number, string> = { 1: "bg-neon-gold text-[#241800]", 2: "bg-neon-blue text-[#00202A]", 3: "bg-neon-pink text-[#22000E]" };

/** What the last one standing says, by how many have fallen */
const TAUNTS = [
  "Дөрвөн босс, хэдхэн анги. Амархан байх нь.",
  "Нэгийг нь л унагасан байна. Бид гурвуулаа!",
  "Хөөе! Яагаад завсарлагаанаар бие биетэйгээ яриад байгаа юм?!",
  "Би... ганцаараа үлдчихлээ үү?",
  "Дараагийн удаа... тавуулаа ирнэ ээ...",
];

function when(contest: ContestView): string {
  if (contest.phase === "done") return "Дууссан";
  return contest.phase === "counting" ? "Дүн гарч байна" : eventWhen(contest);
}

/** Every day of the contest as a tile. A day with a hit is lit. */
function MyDays({ contest, today }: { contest: ContestView; today: number }) {
  const hits = new Set(contest.me.days);
  return (
    <ol className="mt-4 grid grid-cols-7 gap-1.5">
      {contestDays(contest).map((key, i) => {
        const hit = hits.has(i);
        const box = hit ? "bg-volt text-ink" : i === today ? "border-2 border-dashed border-volt" : i < today || today < 0 ? "border border-border text-muted-foreground" : "bg-secondary";
        return (
          <li key={key} className={`flex aspect-[5/6] flex-col items-center justify-center gap-0.5 rounded-xl ${box}`}>
            <span className="text-[11px] font-semibold leading-none" aria-hidden="true">{WEEKDAYS[i % 7]}</span>
            {hit ? <Swords size={21} strokeWidth={2.4} aria-hidden="true" /> : <span className="font-display text-[17px] font-bold leading-none tnum" aria-hidden="true">{Number(key.slice(8))}</span>}
            <span className="sr-only">{Number(key.slice(5, 7))}-р сарын {Number(key.slice(8))}: {hit ? "цохисон" : i === today ? "өнөөдөр, цохиогүй" : i < today ? "цохиогүй" : "болоогүй"}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** What this person did, and what their class did today. */
function Mine({ contest }: { contest: ContestView }) {
  const { me, phase } = contest;
  const today = phase === "live" ? contestDays(contest).indexOf(mongoliaDateKey()) : -1;
  const done = me.days.length;
  const hitToday = me.days.includes(today);
  const classToday = phase === "live" && (
    <p className="mt-3 text-[15px] leading-snug">
      Өнөөдөр {me.className}: <span className="font-display text-lg font-extrabold text-volt tnum">{me.hitToday}</span> <span className="tnum">/ {me.students}</span> сурагч цохисон.
    </p>
  );

  if (!me.student) {
    return phase === "live" ? (
      <section>
        <h2 className={H2}>Танай анги</h2>
        {classToday}
        <Link href={`/lobbies/${me.lobbyId}`} className="btn-game mt-3 w-full text-center">Ангийн quest харах</Link>
      </section>
    ) : null;
  }
  if (me.late) {
    return (
      <section>
        <h2 className={H2}>Чи дундаас нь нэгдсэн</h2>
        <p className="mt-1 text-[15px] leading-snug text-muted-foreground">Энэ удаагийн тоонд орохгүй ч ангийнхаа долоо хоногийн боссыг хамт цохино.</p>
        {classToday}
      </section>
    );
  }
  const text = hitToday
    ? "Өнөөдрийн цохилт орлоо. Маргааш дахиад ир."
    : done >= HITS_FOR_PRIZE
      ? "Шагналд хүрсэн. Одоо ангиа түрүүлүүл."
      : `Өдөрт нэг quest. ${HITS_FOR_PRIZE} өдөр цохивол шагналд хүрнэ.`;
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={H2}>Чиний цохилт</h2>
        <p className="font-display text-2xl font-black text-volt tnum">{done}</p>
      </div>
      {phase === "live" && <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>}
      <MyDays contest={contest} today={today} />
      {classToday}
      {phase === "live" && !hitToday && <Link href={`/lobbies/${me.lobbyId}`} className="btn-game mt-3 w-full text-center">Ангийн quest хийх</Link>}
    </section>
  );
}

function Sides({ contest }: { contest: ContestView }) {
  const { sides, phase, bySchool } = contest;
  const begun = phase !== "soon";
  const best = Math.max(...sides.map((s) => s.score), 0);
  // Two sides that look equal get one more digit
  const shown = sides.filter((s) => s.score > 0).map((s) => showScore(s.score));
  const digits = new Set(shown).size < shown.length ? 2 : 1;
  return (
    <section>
      <h2 className={H2}>{begun ? (bySchool ? "Сургуулиуд" : "Ангиуд") : "Хэн хэн орох вэ?"}</h2>
      {begun && <p className="mt-0.5 text-sm text-muted-foreground">Нэг сурагчид дунджаар хэдэн цохилт ногдсоноор</p>}
      <ol className="mt-2">
        {sides.map((s, i) => (
          <li key={s.key} aria-current={s.mine ? "true" : undefined} className={`border-b border-border py-3.5 last:border-0 ${s.mine ? "-mx-3 rounded-2xl border-0 bg-secondary px-3" : ""}`}>
            <div className="flex items-center gap-3">
              {begun && (
                <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold tnum ${s.score > 0 && PLACE[i + 1] ? PLACE[i + 1] : "text-muted-foreground"}`}>
                  {s.winner ? <Crown size={22} fill="currentColor" role="img" aria-label="Түрүүлсэн" /> : i + 1}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-bold leading-tight [overflow-wrap:anywhere]">{s.name}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{bySchool && `${s.classes.join(", ")} · `}{s.students} сурагч</span>
              </span>
              {begun && (
                <span className="flex-shrink-0 text-right leading-tight">
                  <span className="font-display text-2xl font-extrabold tnum">{showScore(s.score, digits)}</span>
                  <span className="block text-[13px] text-muted-foreground tnum">{s.hits} цохилт</span>
                </span>
              )}
            </div>
            {begun && (
              <div className="ml-13 mt-2 h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
                <motion.div className="h-full origin-left rounded-full bg-volt" initial={{ scaleX: 0 }} animate={{ scaleX: best > 0 ? s.score / best : 0 }} transition={{ duration: 0.8, delay: 0.1 + i * 0.06, ease: [0.16, 1, 0.3, 1] }} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Prizes({ contest, onChange }: { contest: ContestView | null; onChange: () => unknown }) {
  const tile = (value: string, how: string) => <PrizeTile value={value} how={how} purchaseId={contest?.owned[value]} onChange={onChange} />;
  return (
    <section>
      <h2 className={H2}>Шагнал</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {tile(PRIZES.title, `Дөрвөн босс унавал, ${HITS_FOR_PRIZE} өдөр цохисон хүн бүрд`)}
        {tile(PRIZES.frame, `Түрүүлсэн ${contest?.bySchool ? "сургуулийн" : "ангийн"} ${HITS_FOR_PRIZE} өдөр цохисон хүн бүрд`)}
      </ul>
      <p className="mt-3 text-center text-[13px] text-muted-foreground">Зөвхөн тэмцээнээр авна. Дэлгүүрт зарахгүй.</p>
    </section>
  );
}

const RULES = [
  { title: "Өдөрт нэг цохилт", text: `Тухайн өдөр ангийн эхний quest чинь батлагдмагц босс ${HIT} амь алдана. Олныг хийсэн ч өдөрт нэгийг тооцно.` },
  { title: "Хүн бүр чухал", text: `Нийт цохилтыг сурагчийн тоонд хуваадаг. Тиймээс ганц идэвхтэй хүн түрүүлүүлж чадахгүй. Сурагч нь ${SMALL_CLASS} хүрэхгүй ангийг ${SMALL_CLASS} гэж бодно.` },
  { title: "Нэр гарахгүй", text: "Бусад анги танай ангийн нэр, сургууль, тоог л харна. Сурагчийн нэр энд гарахгүй." },
];

const Rules = () => (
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
);

/** Two parts under each other on a phone and side by side where they fit */
const Pair = ({ children }: { children: React.ReactNode }) => <div className="space-y-9 @2xl:grid @2xl:grid-cols-2 @2xl:items-start @2xl:gap-10 @2xl:space-y-0">{children}</div>;

/** Between two contests: what it is, what there is to win, and how a class gets in */
function NoContest() {
  if (FEATURES.classes === "soon") {
    return (
      <>
        <TopBar showBack title="Тэмцээн" />
        <div className="mx-auto max-w-2xl px-4 py-4 lg:max-w-none lg:px-8">
          <Soon feature="classes" title="Анги ангиараа дөрвөн босстой" text="Хэдэн анги нийлж дөрвөн боссыг унагадаг тэмцээн. Хөгжүүлж байна, анги нээгдэхэд эхэлнэ.">
            <Link href="/lobbies" className="btn-game">Одоо багаараа тулалдах</Link>
          </Soon>
        </div>
      </>
    );
  }
  return (
    <div className="relative">
      <TopBar overlay showBack title="Тэмцээн" />
      <CityScene className="px-4 pb-6 pt-[4.75rem] lg:mx-8 lg:rounded-[2rem] lg:p-9" moon={false} tree={false} wordsLeft>
        <div className="mx-auto max-w-md lg:grid lg:max-w-none lg:grid-cols-2 lg:items-center lg:gap-8">
          <div className="text-center lg:text-left">
            <h1 className="font-display text-[2rem] font-black leading-none [text-shadow:0_3px_14px_rgba(0,0,0,.55)] [text-wrap:balance] lg:text-4xl">Анги ангиараа дөрвөн босстой</h1>
            <p className="mt-3 text-[15px] font-semibold leading-snug [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">Одоо тэмцээн алга. Анги чинь дараагийнхад ороход энд болон нүүр хуудсанд гарна.</p>
          </div>
          <FourBosses hp={1} maxHp={1} className="mx-auto mt-6 w-full max-w-[22rem] lg:mt-0" />
        </div>
      </CityScene>

      <div className="@container mx-auto max-w-2xl space-y-9 px-4 py-7 lg:max-w-none lg:px-8">
        <section className="game-card flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
          <span className="min-w-[14rem] flex-1">
            <span className="block font-display text-lg font-bold leading-tight">Танай анги орох уу?</span>
            <span className="mt-1 block text-[15px] leading-snug text-muted-foreground">Ангийг багш нь үүсгэдэг, үнэгүй. Энэ хуудсыг багшдаа явуул.</span>
          </span>
          <Link href="/class" className="btn-game">Багшид зориулсан хуудас</Link>
        </section>
        <Pair>
          <Rules />
          <Prizes contest={null} onChange={() => {}} />
        </Pair>
      </div>
    </div>
  );
}

function Winner({ contest }: { contest: ContestView }) {
  const winners = contest.sides.filter((s) => s.winner);
  const mine = winners.some((s) => s.mine);

  // Once on this phone, for the side that won
  useEffect(() => {
    if (!mine) return;
    const key = `contest-won-${contest.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    buzz([20, 40, 60]);
    confetti({ particleCount: 160, spread: 110, origin: { y: 0.3 }, colors: ["#C8FF3D", "#FF3D8B", "#FFC83D"], disableForReducedMotion: true });
  }, [mine, contest.id]);

  if (winners.length === 0) return null;
  return (
    <section className="rounded-3xl bg-neon-gold px-5 pb-6 pt-5 text-center text-[#241800]">
      <Crown size={44} className="animate-wiggle mx-auto" fill="currentColor" aria-hidden="true" />
      <h2 className="mt-1.5 font-display text-[1.7rem] font-black leading-tight [overflow-wrap:anywhere] [text-wrap:balance]">{winners.map((s) => s.name).join(", ")} түрүүллээ</h2>
      <p className="mx-auto mt-1.5 max-w-xs text-[15px] font-medium leading-snug">{mine ? "Та нар үүнийг хамтдаа хийсэн. Баяр хүргэе!" : "Хамт тулсанд баярлалаа. Дараагийнх нь танайх байж магадгүй."}</p>
    </section>
  );
}

export default function ContestPage() {
  const { contest, isLoading, isError, mutate } = useContest();

  if (!contest && !isLoading && !isError) return <NoContest />;
  if (!contest) {
    return (
      <>
        <TopBar title="Тэмцээн" showBack />
        <div className="mx-auto max-w-2xl px-4 py-6 lg:max-w-none lg:px-8">
          {isLoading ? (
            <div className="skeleton-shimmer h-96 rounded-3xl" />
          ) : (
            <div className="game-card p-7 text-center">
              <h2 className="font-display text-lg font-bold">Уншиж чадсангүй</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">Сүлжээгээ шалгаад дахин нээгээрэй.</p>
              <Link href="/dashboard" className="btn-game mt-4">Нүүр рүү</Link>
            </div>
          )}
        </div>
      </>
    );
  }

  const { phase, hp, maxHp } = contest;
  const fallen = phase === "soon" ? 0 : healthOfFour(hp, maxHp).filter((h) => h === 0).length;
  const over = phase === "done" || phase === "counting";
  return (
    <div className="relative">
      <TopBar overlay showBack title="Тэмцээн" />
      <CityScene className="px-4 pb-6 pt-[4.75rem] lg:mx-8 lg:rounded-[2rem] lg:p-9" moon={false} tree={false}>
        <div className="mx-auto max-w-md">
          <div className="text-center">
            <h1 className="font-display text-[2.2rem] font-black leading-none [overflow-wrap:anywhere] [text-shadow:0_3px_14px_rgba(0,0,0,.55)] [text-wrap:balance]">{contest.title}</h1>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3.5 py-1.5 text-sm font-bold text-[#FFD564]" suppressHydrationWarning>
              <Clock size={15} aria-hidden="true" /> {when(contest)}
            </p>
          </div>
          <div className="relative mx-auto mt-[3.75rem] max-w-[22rem]">
            <FourBosses hp={phase === "soon" ? maxHp : hp} maxHp={maxHp} />
            <motion.p
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.8, type: "spring", stiffness: 320, damping: 20 }}
              className="absolute -top-10 right-[6%] w-max max-w-[14rem] rounded-2xl rounded-br-sm bg-white px-3 py-2 text-[13px] font-semibold leading-snug text-[#16131F] shadow-lg"
            >
              {over && fallen < 4 ? "Бид зогссоор л байна. Гэхдээ... айсан шүү." : TAUNTS[fallen]}
            </motion.p>
          </div>
          {phase !== "soon" && <HpBar hp={hp} max={maxHp} className="mt-4 !bg-black/80" />}
          <p className="mt-3 text-center text-[15px] font-semibold leading-snug [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">
            {fallen === 4 ? "Дөрвүүлээ уналаа. Бүх анги хамтдаа яллаа!" : phase === "soon" ? "Дөрвөн босс нийлээд нэг амьтай болжээ" : over ? `${fallen} босс уналаа` : `${fallen} босс унасан, ${4 - fallen} үлдлээ`}
          </p>
        </div>
      </CityScene>

      <div className="@container mx-auto max-w-2xl space-y-9 px-4 py-7 lg:max-w-none lg:px-8">
        {phase === "done" && <Winner contest={contest} />}
        <Pair>
          {phase !== "soon" && <Mine contest={contest} />}
          <Sides contest={contest} />
          <Prizes contest={contest} onChange={() => mutate()} />
          <Rules />
        </Pair>
      </div>
    </div>
  );
}
