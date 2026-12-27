"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, School } from "lucide-react";
import Boss, { type BossMood } from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import CityOfLights from "@/components/city/CityOfLights";
import HpBar from "@/components/boss/HpBar";
import PillarIcon from "@/components/PillarIcon";
import { QuestFace } from "@/components/QuestDeck";
import { StateTag } from "@/components/Soon";
import { buzz } from "@/lib/haptics";
import { COPY, type Lang } from "@/lib/landing-copy";
import { PILLARS, PILLAR_INFO } from "@/lib/pillars";

const BASE_HP = 900;
/** Three quests of quest-pool.ts, copied: the pool itself would make this page 60 KB heavier. */
const HAND = [
  { title: "👵 Өвөө эмээгийн нууц", description: "Ахмад хүнээс 16 настай байхдаа юу хийдэг байсныг нь асуу. Хамгийн гайхсан зүйлээ зургийн хамт бич.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 25, xpReward: 85, coinReward: 24 },
  { title: "🪜 Лифтгүй өдөр", description: "Өнөөдөр лифтээр биш шатаар 5 давхар өгс. Дээд давхрын дугаартай зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, xpReward: 35, coinReward: 7 },
  { title: "✍️ Зүүн гарын зураач", description: "Зонхилдоггүй гараараа найзынхаа хөргийг 5 минутад зур. Зурагтай нь хамт нэг кадрт оруул.", pillar: "CREATE", difficulty: "EASY", minutes: 10, xpReward: 35, coinReward: 7 },
];
const HAND_EN: Record<string, [string, string]> = {
  "👵 Өвөө эмээгийн нууц": ["👵 Grandma's secret", "Ask an older relative what they did at sixteen. Write down the part that surprised you."],
};
const SAMPLE_EN: Record<string, string> = {
  MOVE: "Dance to one whole song without stopping",
  CREATE: "Cook something new from three things in the fridge",
  CONNECT: "One dinner with every phone in a pile",
  KIND: "Write a thank-you note by hand to a teacher",
  EXPLORE: "Walk down a street near home you have never used",
};
const SAMPLE_MN: Record<string, string> = {
  MOVE: "Нэг дууг эхнээс нь дуустал зогсолтгүй бүжиглэ",
  CREATE: "Хөргөгчний 3 зүйлээр шинэ хоол зохио",
  CONNECT: "Бүх утсыг овоолоод нэг хоол ид",
  KIND: "Багшдаа гараар талархлын зурвас бич",
  EXPLORE: "Огт ороогүй гудамжаар алх",
};

/** Tapping feeds the boss. That is the whole idea of the product in one toy. */
function BossToy({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const [taps, setTaps] = useState(0);
  const [pops, setPops] = useState<number[]>([]);
  const line = t.taps[Math.min(taps, t.taps.length - 1)];
  const max = 1200;
  const hp = Math.min(max, BASE_HP + taps * 30);

  function feed() {
    setTaps((n) => n + 1);
    setPops((p) => [...p.slice(-3), Date.now()]);
    buzz(12);
  }

  return (
    <div className="relative mx-auto w-full max-w-sm">
      <HpBar hp={hp} max={max} />
      <div className="relative mt-5 flex h-[19rem] justify-center">
        <motion.button
          type="button"
          onClick={feed}
          aria-label={t.tapHint}
          animate={{ scale: 1 + Math.min(taps, 10) * 0.016 }}
          whileTap={{ scale: 0.96 + Math.min(taps, 10) * 0.016 }}
          transition={{ type: "spring", stiffness: 400, damping: 14 }}
          className="h-full -translate-x-12"
        >
          <Boss id="SCROLL" health={hp / max} className="h-full w-auto" />
        </motion.button>
        <AnimatePresence>
          {pops.map((id) => (
            <motion.span
              key={id}
              initial={{ y: 0, opacity: 1, scale: 0.6 }}
              animate={{ y: -90, opacity: 0, scale: 1.1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              onAnimationComplete={() => setPops((p) => p.filter((x) => x !== id))}
              className="pointer-events-none absolute left-[34%] top-20 font-display text-3xl font-black text-[#FF7AB0]"
            >
              +30
            </motion.span>
          ))}
          <motion.p
            key={line}
            role="status"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
            className="absolute right-0 top-2 max-w-[8.2rem] sm:max-w-[9.5rem] rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 text-[13px] font-semibold leading-snug text-[#16131F] shadow-lg"
          >
            {line}
          </motion.p>
        </AnimatePresence>
        {taps === 0 && <p className="absolute bottom-6 right-0 rounded-full bg-black/70 px-3 py-1.5 text-[13px] font-semibold leading-snug">{t.tapHint}</p>}
      </div>
    </div>
  );
}

function PhotoDemo({ stamp }: { stamp: string }) {
  const reduced = useReducedMotion();
  return (
    <div className="relative mx-auto w-64 rotate-2 rounded-xl bg-white p-3 pb-12 shadow-2xl">
      <svg viewBox="0 0 240 240" className="w-full rounded-md" role="img" aria-label="Халуун цайтай аяганы зураг">
        <rect width="240" height="240" fill="#2C4A5E" />
        <rect y="150" width="240" height="90" fill="#8A5A3B" />
        <path d="M0 150 H240" stroke="#6E452B" strokeWidth="4" />
        <rect x="26" y="20" width="84" height="94" rx="4" fill="#14263A" stroke="#D8C7A8" strokeWidth="6" />
        <circle cx="86" cy="44" r="8" fill="#F4EFD8" />
        <path d="M29 111 V88 L50 70 L70 88 L88 78 L107 96 V111 Z" fill="#33506B" />
        <ellipse cx="146" cy="202" rx="72" ry="12" fill="#5E3A24" />
        <path d="M88 122 H204 Q202 190 172 200 H120 Q90 190 88 122 Z" fill="#F3EDE0" />
        <path d="M89 134 H203" stroke="#2F6FB5" strokeWidth="6" />
        <path d="M98 158 q9 -10 18 0 t18 0 t18 0 t18 0 t18 0" fill="none" stroke="#2F6FB5" strokeWidth="4" />
        <ellipse cx="146" cy="122" rx="58" ry="12" fill="#C99C6A" stroke="#F3EDE0" strokeWidth="5" />
        <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.7">
          <path d="M126 100 q-12 -16 0 -32 t0 -30" />
          <path d="M160 100 q-12 -16 0 -32 t0 -30" />
        </g>
      </svg>
      <motion.span
        initial={reduced ? false : { scale: 2.6, opacity: 0, rotate: 8 }}
        whileInView={{ scale: 1, opacity: 1, rotate: -13 }}
        viewport={{ once: true, amount: 0.8 }}
        transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.35 }}
        className="absolute bottom-16 right-2 rounded-lg border-[5px] border-[#00784A] bg-white/80 px-2.5 py-0.5 font-display text-xl font-black text-[#00784A]"
      >
        {stamp}
      </motion.span>
    </div>
  );
}

function HitDemo() {
  const reduced = useReducedMotion();
  const [mood, setMood] = useState<BossMood>("idle");
  const [hp, setHp] = useState(640);
  return (
    <motion.div
      className="mx-auto w-full max-w-[17rem]"
      viewport={{ once: true, amount: 0.7 }}
      onViewportEnter={() => {
        setTimeout(() => {
          setHp(555);
          if (reduced) return;
          setMood("hit");
          setTimeout(() => setMood("idle"), 650);
        }, 500);
      }}
    >
      <div className="relative flex justify-center">
        <Boss id="AUTOPLAY" mood={mood} health={0.42} className="h-60 w-auto" />
        {hp < 640 && (
          <motion.span
            initial={reduced ? false : { scale: 0.3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, rotate: -8 }}
            transition={{ type: "spring", stiffness: 420, damping: 14 }}
            className="absolute bottom-6 right-0 font-display text-5xl font-black text-[#C8FF3D] [-webkit-text-stroke:2px_#14170A] [paint-order:stroke_fill]"
          >
            -85
          </motion.span>
        )}
      </div>
      <HpBar hp={hp} max={1200} className="mt-4" />
    </motion.div>
  );
}

export default function Landing({ lang, stats }: { lang: Lang; stats: { quests: number; hours: number; doers: number; kind: number } | null }) {
  const t = COPY[lang];
  const face = (q: (typeof HAND)[number]) => (lang === "en" && HAND_EN[q.title] ? { ...q, title: HAND_EN[q.title][0], description: HAND_EN[q.title][1] } : q);

  return (
    <main lang={lang} className="dark overflow-x-clip bg-[#0B0A12] text-[#F1EFF9]">
      <CityScene sky="season" moon={false} tree="tall" className="min-h-app">
        <div className="mx-auto flex min-h-app max-w-6xl flex-col px-5 pb-10">
          <header className="flex h-16 items-center justify-between">
            <span className="font-display text-xl font-extrabold">SideQuest</span>
            <nav className="flex items-center gap-1 text-sm font-semibold">
              <Link href={lang === "en" ? "/" : "/?lang=en"} className="flex h-11 items-center px-3" hrefLang={lang === "en" ? "mn" : "en"}>
                {t.otherLang}
              </Link>
              <Link href="/login" className="flex h-11 items-center px-3">
                {t.login}
              </Link>
            </nav>
          </header>
          <div className="grid flex-1 items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
            <div className="pt-3">
              <h1 className="font-display text-[clamp(2.15rem,8.6vw,4.4rem)] font-black leading-[1.02] [text-shadow:0_3px_24px_rgba(0,0,0,.45)] [text-wrap:balance]">
                {t.title}
              </h1>
              <p className="mt-4 max-w-[34rem] text-[17px] font-medium leading-relaxed text-white/90 [text-shadow:0_1px_10px_rgba(0,0,0,.6)]">{t.lead}</p>
              <Link href="/register" className="btn-game mt-6 inline-flex items-center gap-2 !px-6 !py-4 text-base">
                {t.start} <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />
              </Link>
              <p className="mt-4 text-[15px] font-medium text-white/85 [text-shadow:0_1px_10px_rgba(0,0,0,.6)]">{t.stage}</p>
            </div>
            <BossToy lang={lang} />
          </div>
        </div>
      </CityScene>

      <section className="mx-auto max-w-5xl px-5 py-20">
        <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t.howTitle}</h2>
        <ol className="mt-12 space-y-20">
          {t.steps.map((step, i) => (
            <li key={step.title} className="grid items-center gap-8 sm:grid-cols-2 sm:gap-14">
              <div className={i % 2 ? "sm:order-2" : ""}>
                <h3 className="font-display text-2xl font-bold leading-tight">{step.title}</h3>
                <p className="mt-3 max-w-md text-[17px] leading-relaxed text-[#C9C4DC]">{step.text}</p>
              </div>
              <div>
                {i === 0 && (
                  <div className="relative mx-auto h-80 w-64">
                    {[2, 1, 0].map((k) => (
                      <motion.div
                        key={k}
                        className="absolute inset-0 origin-bottom"
                        initial={{ rotate: 0, x: 0 }}
                        whileInView={{ rotate: (k - 0.6) * 9, x: k * 16 - 14 }}
                        viewport={{ once: true, amount: 0.6 }}
                        transition={{ type: "spring", stiffness: 160, damping: 17, delay: 0.15 }}
                      >
                        <QuestFace quest={face(HAND[k])} lang={lang} />
                      </motion.div>
                    ))}
                  </div>
                )}
                {i === 1 && <PhotoDemo stamp={t.stamp} />}
                {i === 2 && <HitDemo />}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="py-10">
        <h2 className="mx-auto max-w-5xl px-5 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t.pillarsTitle}</h2>
        <ul className="hide-scrollbar mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 lg:justify-center">
          {PILLARS.map((p) => (
            <li key={p} data-pillar={p} className="pillar-solid relative flex h-72 w-56 flex-shrink-0 snap-center flex-col justify-between overflow-hidden rounded-3xl p-5">
              <PillarIcon pillar={p} size={170} strokeWidth={1.4} className="absolute -bottom-8 -right-8 opacity-[0.16]" />
              <h3 className="font-display text-[1.7rem] font-extrabold">{PILLAR_INFO[p][lang]}</h3>
              <p className="relative text-[17px] font-semibold leading-snug">{(lang === "en" ? SAMPLE_EN : SAMPLE_MN)[p]}</p>
            </li>
          ))}
        </ul>
      </section>

      {stats && (
        <section className="pt-16">
          <div className="mx-auto max-w-5xl px-5">
            <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t.cityTitle}</h2>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#C9C4DC]">
              {t.cityText} <strong className="text-[#FFD37A]">{t.cityNow(stats.kind)}</strong>
            </p>
          </div>
          <CityOfLights total={stats.kind} label={`${t.cityTitle}. ${t.cityNow(stats.kind)}`} className="mx-auto mt-2 block w-full max-w-5xl sm:[mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]" />
        </section>
      )}

      {stats && stats.quests > 0 && (
        <section className="mx-auto max-w-5xl px-5 py-20">
          <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t.numbersTitle}</h2>
          <ul className="mt-6 space-y-1 font-display text-xl font-bold leading-snug text-[#C8FF3D] sm:text-3xl">
            {t.numbers(stats.quests, stats.hours, stats.doers).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <Link href={lang === "en" ? "/impact?lang=en" : "/impact"} className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold underline underline-offset-4">
            {t.numbersLink}
          </Link>
        </section>
      )}

      <section className="mx-auto max-w-5xl px-5 pb-20 pt-6">
        <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t.rulesTitle}</h2>
        <ul className="mt-7 max-w-2xl space-y-5">
          {t.rules.map((rule) => (
            <li key={rule} className="flex gap-3.5 text-[17px] leading-relaxed">
              <Check size={24} strokeWidth={3} className="mt-0.5 flex-shrink-0 text-[#C8FF3D]" aria-hidden="true" /> {rule}
            </li>
          ))}
        </ul>
      </section>

      <CityScene sky="clear" moon={false} className="px-5 pb-4 pt-24 text-center">
        <h2 className="mx-auto max-w-2xl font-display text-[clamp(1.9rem,7vw,3.4rem)] font-black leading-[1.05] [text-wrap:balance]">{t.endTitle}</h2>
        <Link href="/register" className="btn-game mt-8 inline-flex items-center gap-2 !px-7 !py-4 text-base">
          {t.start} <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />
        </Link>
        <p className="mt-6">
          <Link href="/class" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"><School size={20} className="flex-shrink-0" aria-hidden="true" /> {t.teacher}</Link>
          <StateTag feature="classes" soon={lang === "en" ? "Coming soon" : undefined} className="ml-2 align-middle" />
        </p>
        <footer className="mt-72 -mx-5 bg-[#0B0A16] flex flex-wrap items-center justify-center gap-x-5 text-[13px] font-medium text-white/85">
          <Link href="/help" className="flex h-11 items-center">{t.help}</Link>
          <Link href={lang === "en" ? "/impact?lang=en" : "/impact"} className="flex h-11 items-center">{t.impact}</Link>
          <Link href="/terms" className="flex h-11 items-center">{t.terms}</Link>
          <Link href="/privacy" className="flex h-11 items-center">{t.privacy}</Link>
          <a href="https://www.met.no/en" className="flex h-11 items-center" rel="noreferrer" target="_blank">{t.weather}</a>
        </footer>
      </CityScene>
    </main>
  );
}
