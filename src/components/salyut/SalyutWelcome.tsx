"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimationControls, useInView } from "framer-motion";
import confetti from "canvas-confetti";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import OpenInBrowser from "@/components/auth/OpenInBrowser";
import Boss, { type BossMood } from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import { buzz } from "@/lib/haptics";
import { COPY } from "@/lib/landing-copy";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import CrayonPhone from "./CrayonPhone";
import { CrayonSky, FarHill, NearHill } from "./CrayonSky";
import Fireworks, { TapFireworks, type Spark } from "./Fireworks";
import styles from "./salyut.module.css";
import { useBlink } from "./useBlink";

export type SalyutFrom = "reveal" | "sent";

/** The crayon world asks, the neon world answers. */
const ASKS: Record<SalyutFrom, { title: string; text: string }> = {
  reveal: { title: "Салют буулаа. Маргааш юу хийх вэ?", text: "Энэ шөнө найзууд чинь чамайг бодсон. Маргаашаас тэдэнтэйгээ жинхэнээсээ уулзаарай." },
  sent: { title: "Салют чинь ниссэн. Одоо юу хийх вэ?", text: "Салют нэг шөнө гэрэлтэнэ. Найзуудтайгаа харин өдөр бүр уулзаж болно." },
};
const ANSWER = { title: "Утсаа тавь. Найзуудтайгаа боссыг ял.", text: "SideQuest өдөр бүр багт чинь бодит амьдралын quest өгнө. Хийсэн quest бүр мангасыг цохино." };

/** Three quests of quest-pool.ts, copied like the ones on the front page */
const QUESTS = [
  { title: "Өвөө эмээгийн нууц", text: "16 настайдаа юу хийдэг байсныг нь асуу.", boss: "Хөөе! Хэн ярилц гэсэн юм бэ?" },
  { title: "Лифтгүй өдөр", text: "Өнөөдөр 5 давхар шатаар өгс.", boss: "Битгий бос! Ганцхан видео үз..." },
  { title: "Зүүн гарын зураач", text: "Найзынхаа хөргийг 5 минутад зур.", boss: "Өө, өвдөж байна!" },
];

/** What the phone says when it is poked. The monster has its own words, the ones of the front page. */
const GIGGLES = ["Хи хи, гижиг хүрлээ!", "Намайг халаасалчих.", "Найз руугаа залгаач!", "Дахиад нэг салют?"];
const GREETING = "Шинэ жилийн мэнд!";

// The introduction stands behind the #. It stays there until the press, so that a reload and "open in Chrome" keep it.
const INTRODUCTION = /^#([\w-]+\.[\w-]+\.[\w-]+)$/;
const never = () => () => {};
const useIntroduction = () => useSyncExternalStore(never, () => window.location.hash.match(INTRODUCTION)?.[1] ?? "", () => "");

/** Only to say hello. Whether it is true is for the server to find out. */
function nameIn(token: string): string {
  try {
    const bytes = Uint8Array.from(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const { name } = JSON.parse(new TextDecoder().decode(bytes));
    return typeof name === "string" ? name : "";
  } catch {
    return "";
  }
}

/** The same words in both hands, or two different ones. Only one of them is seen. */
function Two({ salyut, quest = salyut, crayon = "", neon = "" }: { salyut: string; quest?: string; crayon?: string; neon?: string }) {
  return (
    <span className={styles.two}>
      <span className={`${styles.salyut} ${crayon}`}>{salyut}</span>
      <span className={`${styles.quest} ${neon}`} aria-hidden={salyut === quest || undefined}>{quest}</span>
    </span>
  );
}

/** The door between salyut.space and this app. It blinks, and every time the other one of the two stands there. */
export default function SalyutWelcome({ from, back, free, noPayments, contact }: { from: SalyutFrom; back: string; free: boolean; noPayments: boolean; contact: string }) {
  const router = useRouter();
  const token = useIntroduction();
  const name = token && nameIn(token);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number[]>([]);
  const [hit, setHit] = useState(false);
  const [asleep, setAsleep] = useState(false);
  const [mine, setMine] = useState(false);
  /** Pokes at whoever stands there. They start anew with every blink. */
  const [pokes, setPokes] = useState({ visit: 0, n: 0 });
  const [playing, setPlaying] = useState(false);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const hop = useAnimationControls();
  const top = useRef<HTMLElement>(null);
  const seen = useInView(top, { amount: 0.55 });
  const { world, shut, visit, calm, blinkTo, onShut } = useBlink(seen && !mine && !busy && !playing);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => { timers.current.forEach(clearTimeout); clearTimeout(rest.current); }, []);
  const newYear = useSyncExternalStore(never, () => mongoliaDateKey().endsWith("-01-01"), () => false);

  const quest = world === "quest";
  const won = done.length === QUESTS.length;
  const mood: BossMood = won ? "defeated" : hit ? "hit" : "idle";
  const last = done.at(-1);
  const poked = pokes.visit === visit ? pokes.n : 0;
  // The last line of the front page is too long for the bubble here
  const fed = COPY.mn.taps.slice(1, 4);
  const says = quest
    ? won ? "За за... унтлаа." : poked ? fed[(poked - 1) % fed.length] : last === undefined ? "Ганцхан видео үз. Ганцхан..." : QUESTS[last].boss
    : asleep ? (poked ? "Чшш... унтаж байна." : "Хррр...") : poked ? GIGGLES[(poked - 1) % GIGGLES.length] : newYear ? GREETING : "Би зүгээр л утас.";

  /** Somebody plays here. The page does not blink until they have stopped. */
  function play() {
    setPlaying(true);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => setPlaying(false), 3500);
  }
  function poke() {
    play();
    buzz(10);
    setPokes({ visit, n: poked + 1 });
    const side = poked % 2 ? 1 : -1;
    if (!calm && !quest) hop.start({ scaleY: [0.84, 1.07, 0.98, 1], scaleX: [1.1, 0.95, 1.01, 1], rotate: [7 * side, -5 * side, 2 * side, 0], transition: { duration: 0.55 } });
  }
  /** A firework where the finger was, but not under a button */
  function light(e: MouseEvent<HTMLElement>) {
    if (calm || (e.target as Element).closest("a, button")) return;
    play();
    const box = e.currentTarget.getBoundingClientRect();
    const spark = { id: Date.now(), x: e.clientX - box.left, y: e.clientY - box.top };
    setSparks((all) => [...all.slice(-7), spark]);
  }

  function tick(i: number) {
    timers.current.forEach(clearTimeout);
    setMine(true);
    setAsleep(false);
    if (done.includes(i)) return setDone(done.filter((x) => x !== i));
    const now = [...done, i];
    // Only the monster can be hit, so the page blinks first when the nice phone stands there
    const wait = quest ? 0 : calm ? 0 : 330;
    if (!quest) blinkTo("quest");
    timers.current = [
      setTimeout(() => { setDone(now); setHit(true); buzz(18); }, wait),
      setTimeout(() => setHit(false), wait + 560),
    ];
    if (now.length < QUESTS.length) return;
    // Beaten: one more blink, and it is only a phone again
    timers.current.push(setTimeout(() => {
      confetti({ particleCount: 90, spread: 75, startVelocity: 38, origin: { y: 0.45 }, colors: ["#C8FF3D", "#FF3D8B", "#F6D36B", "#86C5E4"], disableForReducedMotion: true });
    }, wait + 250), setTimeout(() => { setAsleep(true); blinkTo("salyut"); }, wait + 2600));
  }

  async function start() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/salyut", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const answer = await res.json();
      if (!res.ok) throw new Error(answer.error);
      if (answer.say) toast.info(answer.say);
      router.push(answer.next);
    } catch (e) {
      toast.error((e instanceof Error && e.message) || "Сүлжээний алдаа гарлаа");
      setBusy(false);
    }
  }

  const look = `${styles.button} inline-flex h-14 w-full items-center justify-center gap-2 px-7 text-lg font-semibold sm:w-auto sm:min-w-72`;
  const go = token ? (
    <button type="button" onClick={start} disabled={busy} className={look}>
      {busy ? "Нээж байна..." : <>Тоглож эхлэх <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" /></>}
    </button>
  ) : (
    <Link href="/register" className={look}>Тоглож эхлэх <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" /></Link>
  );
  const title = "text-[2.05rem] leading-[1.12] [text-wrap:balance] sm:text-5xl";

  return (
    <div data-world={world} className={`${styles.page} relative isolate min-h-app overflow-hidden`}>
      <div className={`${styles.lid} ${styles.upper}`} data-shut={shut} aria-hidden="true" />
      <div className={`${styles.lid} ${styles.lower}`} data-shut={shut} onTransitionEnd={(e) => shut && e.propertyName === "transform" && onShut()} aria-hidden="true" />

      <main>
        <section ref={top} onClick={light} className="relative isolate">
          {/* Both skies are always there, so that the lids open on a finished picture */}
          <div className={`${styles.salyut} ${styles.wash} absolute inset-0 -z-10`}><CrayonSky /></div>
          <div className={`${styles.quest} absolute inset-0 -z-10`}><CityScene at="night" sky="season" moon={false} className="h-full"><span /></CityScene></div>
          {!calm && !quest && <div className="absolute inset-x-0 top-0 -z-10 mx-auto h-[30rem] max-w-4xl"><Fireworks key={visit} /></div>}
          <TapFireworks sparks={sparks} neon={quest} onDone={(id) => setSparks((all) => all.filter((s) => s.id !== id))} />

          <header className={`${styles.voice} mx-auto grid h-16 max-w-5xl grid-cols-[1fr_auto_1fr] items-center px-5 text-[15px] font-semibold`}>
            <a href={back} className="flex min-h-11 items-center justify-self-start underline decoration-[var(--accent)] decoration-2 underline-offset-[6px]">Буцах</a>
            {/* Whoever presses it blinks by hand from then on */}
            <button type="button" onClick={() => { setMine(true); blinkTo(quest ? "salyut" : "quest"); }} aria-label="Нүдээ анивчуулах: нөгөө харагдац" className="press flex h-11 w-14 items-center justify-center">
              <svg viewBox="0 0 48 30" className="w-11 overflow-visible" aria-hidden="true">
                <g style={{ transform: `scaleY(${shut ? 0.08 : 1})`, transformOrigin: "24px 15px", transition: "transform 0.14s ease-in" }}>
                  <path d="M3 15 Q24 -7 45 15 Q24 37 3 15 Z" fill="#FFFAF0" stroke={quest ? "#FF3D8B" : "#6A4433"} strokeWidth="3" strokeLinejoin="round" />
                  <circle cx="24" cy="15" r="7.500" fill={quest ? "#FF3D8B" : "#D9553D"} />
                  <circle cx="24" cy="15" r="3.500" fill="#1B1020" />
                  <circle cx="21.500" cy="12.500" r="1.800" fill="#fff" />
                </g>
              </svg>
            </button>
            <Link href="/login" className="flex min-h-11 items-center justify-self-end">Нэвтрэх</Link>
          </header>

          <div className="mx-auto flex max-w-2xl flex-col items-center px-5 pt-3 text-center">
            {name && <p className={`${styles.voice} mb-2 max-w-full truncate text-lg font-semibold text-[var(--accent)]`}>Сайн уу, {name}!</p>}
            {/* Read aloud once and whole. The blinking is only for the eyes. */}
            <h1><span className="sr-only">{ASKS[from].title} {ANSWER.title}</span><span aria-hidden="true"><Two salyut={ASKS[from].title} quest={ANSWER.title} crayon={`${styles.lettered} ${title} font-extrabold`} neon={`font-display ${title} font-black sm:!text-[2.6rem]`} /></span></h1>
            <svg viewBox="0 0 160 12" className={`${styles.salyut} mt-1.5 h-3 w-40`} fill="none" strokeLinecap="round" aria-hidden="true">
              <path d="M3 6 Q70 0 156 3" stroke="#F6D36B" strokeWidth="3" />
              <path d="M18 9.500 Q80 5 141 7" stroke="#F6D36B" strokeOpacity="0.55" strokeWidth="2.400" />
            </svg>
            <p className="mt-2 max-w-lg text-[17px] leading-relaxed text-[var(--quiet)]"><span className="sr-only">{ASKS[from].text} {ANSWER.text}</span><span aria-hidden="true"><Two salyut={ASKS[from].text} quest={ANSWER.text} crayon={`${styles.hand} [text-wrap:pretty]`} neon="font-medium [text-wrap:pretty]" /></span></p>
            <div className="mt-6 w-full sm:w-auto">
              {token && <div className="mx-auto max-w-md text-left"><OpenInBrowser /></div>}
              {go}
            </div>
            <p className={`${styles.voice} mt-3.5 text-[15px] leading-snug text-[var(--quiet)]`}>
              {token && <>Имэйлээ дахин бичихгүй, нууц үг ч хэрэггүй.<br /></>}
              Хөгжүүлэлтийн шатанд яваа{free && ", одоогоор үнэгүй"}.
            </p>
          </div>

          {/* One place for the phone. What it is depends on the blink. */}
          <div className="relative mt-1 h-[21rem] sm:h-[25rem]">
            <FarHill className={`${styles.salyut} absolute inset-x-0 bottom-6 h-44 w-full sm:h-56`} />
            {/* The monster climbs out of the street */}
            <div className="absolute inset-x-0 bottom-8 top-0 overflow-hidden">
              <motion.div
                className={`${styles.quest} absolute bottom-0 left-1/2 w-44 -translate-x-1/2 sm:w-56`}
                initial={false}
                animate={{ y: won ? "5%" : "-2%" }}
                transition={{ type: "spring", stiffness: 120, damping: 15 }}
              >
                {/* Every tap on a screen feeds it, so it grows */}
                <motion.button type="button" onClick={poke} aria-label="Мангасыг дарах" animate={{ scale: won ? 1 : 1 + Math.min(poked, 8) * 0.025 }} whileTap={{ scale: 0.95 }} transition={{ type: "spring", stiffness: 400, damping: 14 }} className="block w-full origin-bottom">
                  <Boss id="SCROLL" health={1 - done.length / QUESTS.length} mood={mood} className="w-full" />
                </motion.button>
              </motion.div>
            </div>
            <NearHill className={`${styles.salyut} absolute inset-x-0 bottom-0 h-24 w-full sm:h-32`} />
            {/* The phone stands on the snow. It hops a little every time it is seen again. */}
            <motion.div
              key={calm ? "calm" : visit}
              className={`${styles.salyut} absolute bottom-3 left-1/2 w-44 origin-bottom -translate-x-1/2 sm:bottom-5 sm:w-56`}
              initial={calm ? false : visit ? { y: 0, scaleY: 0.86, scaleX: 1.08 } : { y: 46, scaleY: 0.5, scaleX: 0.7, opacity: 0 }}
              animate={{ y: 0, scaleY: 1, scaleX: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 11, delay: visit ? 0.12 : 0.9 }}
            >
              <motion.button type="button" onClick={poke} aria-label="Утсыг гижигдэх" animate={hop} className="block w-full origin-bottom">
                <CrayonPhone asleep={asleep} className="w-full" />
              </motion.button>
            </motion.div>
            <motion.p
              key={`${says}${calm}`}
              role={mine || poked ? "status" : undefined}
              initial={calm ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 24, delay: poked ? 0 : visit || done.length || calm ? 0.12 : 1.5 }}
              className={`${styles.speech} ${styles.voice} absolute left-[calc(50%+4.2rem)] top-3 max-w-[7.6rem] px-3 py-2 text-[14px] font-semibold leading-snug sm:left-[calc(50%+6rem)] sm:max-w-[12rem] sm:text-base`}
            >
              {says}
            </motion.p>
          </div>
        </section>

        <section className="relative -mt-px bg-[var(--ground)] px-5 pb-14 pt-8">
          <div className={`${styles.card} mx-auto max-w-lg px-5 pb-5 pt-7 sm:px-7`}>
            <h2>
              {won
                ? <Two salyut="Ингэж л ялдаг юм." crayon={`${styles.lettered} text-2xl font-extrabold leading-tight`} neon="font-display text-2xl font-black leading-tight" />
                : <Two salyut="Чагтлаад мангасыг цохиорой" crayon={`${styles.lettered} text-2xl font-extrabold leading-tight`} neon="font-display text-2xl font-black leading-tight" />}
            </h2>
            <p className="mt-1.5 text-base leading-snug text-[var(--card-quiet)]"><Two salyut={won ? "Жинхэнэ тоглоомд quest-ийг чинь найзууд чинь зургаар баталдаг." : "Жишээ quest-үүд. Жинхэнийг нь өдөр бүр багаараа авна."} crayon={styles.hand} /></p>
            <ul className="mt-4">
              {QUESTS.map((q, i) => {
                const on = done.includes(i);
                return (
                  <li key={q.title} className={`border-t-2 border-[var(--card-line)] ${quest ? "" : "border-dashed"}`}>
                    <button type="button" role="checkbox" aria-checked={on} onClick={() => tick(i)} className="flex w-full items-center gap-3.5 py-3.5 text-left">
                      <svg viewBox="0 0 32 32" className="w-9 flex-shrink-0 overflow-visible" aria-hidden="true">
                        <path d={quest ? "M9 4 H23 Q28 4 28 9 V23 Q28 28 23 28 H9 Q4 28 4 23 V9 Q4 4 9 4 Z" : "M5 6 Q16 3.500 27 5.500 Q29 16 27.500 27 Q16 29 5.500 27.500 Q3 16 5 6 Z"} fill={on ? "var(--box-on)" : "var(--box)"} stroke={on && quest ? "var(--box-on)" : "var(--box-line)"} strokeWidth="2.4" strokeLinejoin="round" />
                        <motion.path d={quest ? "M10 16.500 L14.500 21 L22.500 11.500" : "M9 16 Q12 19 14 23 Q19 12 29 4"} fill="none" stroke="var(--tick)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={{ duration: calm ? 0 : 0.25 }} />
                      </svg>
                      <span className="min-w-0 flex-1">
                        <Two salyut={q.title} crayon={`${styles.hand} text-lg font-bold leading-snug`} neon="text-lg font-bold leading-snug" />
                        <span className="block text-[15px] leading-snug text-[var(--card-quiet)]"><Two salyut={q.text} crayon={styles.hand} /></span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <AnimatePresence initial={false}>
              {won && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: calm ? 0 : 0.3, ease: [0.16, 1, 0.3, 1] }} className="-mx-5 -mb-5 overflow-hidden sm:-mx-7">
                  <div className="flex justify-center px-6 pb-10 pt-3">{go}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className={`${styles.voice} mx-auto mt-9 max-w-lg px-2 text-center`}>
            <h2 className="text-lg font-bold">Шударгаар хэлэхэд</h2>
            <p className="mt-1.5 text-base leading-relaxed text-[var(--quiet)] [text-wrap:pretty]">
              SideQuest хөгжүүлэлтийн шатандаа байна. Зарим юм алдаж, өөрчлөгдөж магадгүй.{free && ` ${noPayments ? "Төлбөрийн систем холбоогүй тул одоогоор" : "Одоогоор"} бүгд үнэгүй. Төлбөртэй зүйл гарвал урьдчилж хэлнэ.`}
            </p>
            <a href={contact} className="mt-1 inline-flex min-h-11 items-center font-semibold underline decoration-[var(--accent)] decoration-2 underline-offset-[6px]">Алдаа олсон бол хэлээрэй</a>
          </div>
        </section>
      </main>
    </div>
  );
}
