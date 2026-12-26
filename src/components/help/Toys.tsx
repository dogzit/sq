"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { Check, CloudRain, Hand, HandFist, RotateCcw, Scissors, Snowflake, Sun, X, Zap, type LucideIcon } from "lucide-react";
import AvatarFrame from "@/components/AvatarFrame";
import Boss, { type BossMood } from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import HpBar from "@/components/boss/HpBar";
import { splitLeadingEmoji } from "@/components/QuestCard";
import { SwipeCard } from "@/components/QuestDeck";
import PetArt, { ink } from "@/components/pair/PetArt";
import GiftBox from "@/components/secret/GiftBox";
import { BOSSES } from "@/lib/bosses";
import type { Chapter } from "@/lib/guide";
import { buzz } from "@/lib/haptics";
import { BOSS_HP, CARDS, GIFTS, HITS, PET, WEATHER } from "@/lib/help-toys";
import { DEEDS } from "@/lib/secret-content";
import { SHOP_ITEMS } from "@/lib/shop-catalog";
import Marmot from "./Marmot";
import Sticker from "./Sticker";

const OUT = [0.16, 1, 0.3, 1] as const;
const icon = { size: 19, strokeWidth: 2.6, "aria-hidden": true } as const;

/** A small stage, what is said about it, and the buttons under both. `open` lets things fly out of the stage. */
function Frame({ stage, words, open = false, children }: { stage: React.ReactNode; words: string; open?: boolean; children: React.ReactNode }) {
  return (
    <div className="h-full rounded-3xl border border-border bg-card p-3.5 lg:h-auto">
      <div className="flex gap-3.5 lg:block">
        <div aria-hidden="true" className={`relative isolate h-[8.5rem] w-[8.5rem] flex-shrink-0 rounded-2xl text-white max-[359px]:w-[7rem] lg:h-44 lg:w-full ${open ? "" : "overflow-hidden bg-[#17122B]"}`}>{stage}</div>
        <p className="min-w-0 flex-1 text-[15px] font-medium leading-[1.32] [text-wrap:pretty] lg:mt-3.5 lg:min-h-[5.1rem]" aria-live="polite">{words}</p>
      </div>
      <div className="mt-3 flex gap-2">{children}</div>
    </div>
  );
}

function Press({ on, onClick, label, children }: { on?: boolean; onClick: () => void; label?: string; children: React.ReactNode }) {
  return (
    <button
      onClick={() => {
        buzz(10);
        onClick();
      }}
      aria-pressed={on}
      aria-label={label}
      className={`btn-game-outline flex min-h-11 flex-1 items-center justify-center gap-1.5 !px-2 tnum ${on ? "!text-volt" : ""}`}
    >
      {children}
    </button>
  );
}

/** Things that hop into place each time `at` changes */
const Hop = ({ at, className = "", children }: { at: string | number; className?: string; children: React.ReactNode }) => (
  <motion.div key={at} className={className} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 20 }}>
    {children}
  </motion.div>
);

function CardFace({ quest }: { quest: (typeof CARDS)[number] }) {
  const { emoji, rest } = splitLeadingEmoji(quest.title);
  return (
    <div data-pillar={quest.pillar} className="pillar-solid flex h-full flex-col rounded-2xl p-3">
      <span className="text-[2.1rem] leading-none">{emoji}</span>
      <span className="mt-2 font-display text-[15px] font-extrabold leading-[1.12]">{rest}</span>
      <span className="mt-auto inline-flex items-center gap-1 font-display text-[13px] font-bold tnum"><Zap size={14} fill="currentColor" /> {quest.xp} XP</span>
    </div>
  );
}

/** Эхлэх: the cards of the morning */
function Cards() {
  const [at, setAt] = useState(0);
  const [took, setTook] = useState<boolean | null>(null);
  const reduced = useReducedMotion();
  const card = (i: number) => CARDS[i % CARDS.length];
  const next = (yes: boolean) => {
    setTook(yes);
    setAt((n) => n + 1);
  };
  return (
    <Frame
      open
      words={took === null ? "Өглөө бүр ийм картууд ирнэ. Баруун тийш шудрахад авна, зүүн тийш шудрахад дараагийнх гарна." : took ? `«${splitLeadingEmoji(card(at - 1).title).rest}» чинийх боллоо! Одоо утсаа тавиад хийхэд л болно.` : "Өнгөрлөө. Карт гомддоггүй. Энэ нь яаж байна?"}
      stage={
        <div className="absolute inset-0 mx-auto max-w-[8.5rem] lg:inset-y-1">
          <div className="absolute inset-0 origin-bottom translate-y-2 scale-90 opacity-60"><CardFace quest={card(at + 1)} /></div>
          {reduced ? (
            <div className="absolute inset-0"><CardFace quest={card(at)} /></div>
          ) : (
            <AnimatePresence initial={false} custom={!!took}>
              <SwipeCard key={at} yes="АВЛАА" no="ӨӨР" picked={!!took} onThrow={() => next(false)} onPick={() => next(true)}><CardFace quest={card(at)} /></SwipeCard>
            </AnimatePresence>
          )}
        </div>
      }
    >
      <Press onClick={() => next(false)}><X {...icon} /> Өөр</Press>
      <Press onClick={() => next(true)}><Check {...icon} /> Авъя</Press>
    </Frame>
  );
}

const SKY: Record<string, LucideIcon> = { snow: Snowflake, rain: CloudRain, clear: Sun };

/** Quest: the same morning in other weather */
function Weather() {
  const [at, setAt] = useState(0);
  const day = WEATHER[at];
  return (
    <Frame
      words={day.words}
      stage={
        <CityScene sky={day.sky} at={day.hour} tree={false} className="h-full">
          <Hop at={at} className="absolute inset-x-0 bottom-2 text-center text-[3.4rem] leading-none drop-shadow-[0_3px_3px_rgba(0,0,0,.45)]">{splitLeadingEmoji(day.title).emoji}</Hop>
        </CityScene>
      }
    >
      {WEATHER.map((w, i) => {
        const Icon = SKY[w.sky];
        return <Press key={w.sky} on={i === at} onClick={() => setAt(i)}><Icon {...icon} /> {w.degrees}</Press>;
      })}
    </Frame>
  );
}

const PHOTOS = [
  {
    quest: "Цасан хүн хий",
    good: true,
    right: "Тийм ээ: цасан хүн ч, хийсэн нь ч харагдаж байна. Санал бүрт 2 coin авна.",
    wrong: "Хатуу шүүгч юм аа! Цасан хүн ч, хийсэн нь ч энд байна шүү дээ.",
    art: <><path d="M0 92 C30 84 70 96 120 86 V120 H0Z" fill="#EAF2FF" /><g transform="translate(-6 18) scale(.72)"><Marmot mood="happy" scarf wave /></g><text x="92" y="98" fontSize="46" textAnchor="middle">⛄</text></>,
  },
  {
    quest: "1 км гүй",
    good: false,
    right: "Зөв харлаа. Гүйгээгүй, унтаж байна. Мэргэн нэг удаа дахин оролдож болно.",
    wrong: "Дахиад нэг хар даа. Энэ гүйж байгаа царай мөн үү?",
    art: <><rect y="78" width="120" height="42" fill="#5B4A8E" /><text x="20" y="114" fontSize="24">👟</text><g transform="translate(24 4) scale(.74)"><Marmot mood="sleepy" /></g><path d="M34 82 C50 74 88 74 104 82 L110 120 H28Z" fill="#3DB9FF" {...ink} /><path d="M33 90 C52 83 88 83 105 90" fill="none" stroke="#fff" strokeWidth="3" /><g fill="#fff" className="font-display" fontWeight="800"><text x="98" y="34" fontSize="17" className="pet-zzz">z</text><text x="108" y="20" fontSize="12" className="pet-zzz" style={{ animationDelay: "-1.2s" }}>z</text></g></>,
  },
  {
    quest: "Ээждээ цай аягалж өг",
    good: true,
    right: "Тийм ээ. Халуун цай, сэтгэл хангалуун царай. Мэргэн шагналаа авлаа.",
    wrong: "Цай нь халуун, царай нь үнэн. Ингэхэд юу дутсан юм бэ?",
    art: <><rect y="88" width="120" height="32" fill="#8A5E3B" /><g transform="translate(-4 14) scale(.76)"><Marmot mood="happy"><text textAnchor="middle" fontSize="34" y="8">🍵</text></Marmot></g><text x="92" y="100" fontSize="36" textAnchor="middle">🫖</text></>,
  },
];

/** Зураг ба санал: did he do it? */
function Votes() {
  const [at, setAt] = useState(0);
  const [vote, setVote] = useState<boolean | null>(null);
  const photo = PHOTOS[at % PHOTOS.length];
  return (
    <Frame
      words={vote === null ? `Мэргэн «${photo.quest}» гэсэн quest-ээ илгээжээ. Чи юу гэж бодож байна?` : vote === photo.good ? photo.right : photo.wrong}
      stage={
        <Hop at={at} className="flex h-full items-center justify-center">
          <div className="relative -rotate-3 rounded-lg bg-white p-1.5 pb-4 shadow-lg">
            <svg viewBox="0 0 120 120" className="block w-[6.1rem] rounded-[5px] max-[359px]:w-[5.2rem] lg:w-32" style={{ background: "linear-gradient(#2B2350, #6A55B8)" }}>{photo.art}</svg>
            {vote !== null && (
              <motion.span initial={{ scale: 2.2, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ duration: 0.2, ease: OUT }} className={`absolute inset-x-0 top-[54%] mx-auto w-fit rounded-lg border-4 bg-black/65 px-1.5 font-display text-[13px] font-black ${vote ? "border-[#3DE394] text-[#3DE394]" : "border-[#FF7A85] text-[#FF7A85]"}`}>
                {vote ? "БАТАЛСАН" : "ҮГҮЙ"}
              </motion.span>
            )}
          </div>
        </Hop>
      }
    >
      {vote === null ? (
        <>
          <Press onClick={() => setVote(false)}><X {...icon} /> Үгүй ээ</Press>
          <Press onClick={() => setVote(true)}><Check {...icon} /> Хийсэн!</Press>
        </>
      ) : (
        <Press onClick={() => { setVote(null); setAt((n) => n + 1); }}>Дараагийн зураг</Press>
      )}
    </Frame>
  );
}

/** Босс: every quest hits it */
function Fight() {
  const [hits, setHits] = useState(0);
  const [hurt, setHurt] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const hp = Math.max(0, BOSS_HP - HITS.slice(0, hits).reduce((sum, h) => sum + h.xp, 0));
  const last = HITS[hits - 1];
  const boss = BOSSES[0];
  const mood: BossMood = hp === 0 ? "defeated" : hurt ? "hit" : "idle";
  function hit() {
    clearTimeout(timer.current);
    if (hp === 0) return setHits(0);
    setHits((n) => n + 1);
    setHurt(true);
    timer.current = setTimeout(() => setHurt(false), 560);
  }
  return (
    <Frame
      words={
        !last ? `Батлагдсан quest бүр босст цохилт болно. ${boss.name}: «${boss.taunts[0]}»`
        : hp === 0 ? `«${splitLeadingEmoji(last.title).rest}» дуусгалаа! Хамгийн жижиг quest ч хэрэгтэй. Цохисон хүн бүр 60 XP, 60 coin авна.`
        : `«${splitLeadingEmoji(last.title).rest}»: ${last.xp} XP, ${last.xp} цохилт. ${boss.name}: «${boss.taunts[hp > 250 ? 1 : 2]}»`
      }
      stage={
        <>
          <Boss id="SCROLL" mood={mood} health={hp / BOSS_HP} className="absolute inset-x-0 top-1 mx-auto h-[6.4rem] lg:h-36" />
          <HpBar hp={hp} max={BOSS_HP} className="!absolute inset-x-2 bottom-2" />
          <AnimatePresence>
            {last && hurt && (
              <motion.span key={hits} initial={{ x: -70, y: 40, scale: 0.6, rotate: -160 }} animate={{ x: 0, y: 0, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 1.5 }} transition={{ duration: 0.22, ease: "easeIn" }} className="absolute left-1/2 top-7 -ml-5 text-[2.4rem] leading-none">
                {splitLeadingEmoji(last.title).emoji}
              </motion.span>
            )}
          </AnimatePresence>
        </>
      }
    >
      <Press onClick={hit}>{hp === 0 ? <><RotateCcw {...icon} /> Дахин тулалдах</> : <><Zap {...icon} /> Quest-ээр цохих</>}</Press>
    </Frame>
  );
}

/** Баг ба найзууд: a deed for the secret friend */
function Secret() {
  const [deed, setDeed] = useState<(typeof DEEDS)[number] | null>(null);
  const [shut, setShut] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function draw() {
    const others = DEEDS.filter((d) => d !== deed);
    setShut(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDeed(others[Math.floor(Math.random() * others.length)]);
      setShut(false);
    }, deed ? 260 : 0);
  }
  return (
    <Frame
      words={shut || !deed ? "«Нууц найз»: сугалаагаар нэг найз оногдоно. Чи түүнд нэрээ хэлэлгүй сайн зүйл хийнэ. Юу байж болох вэ?" : `${deed.title}. ${deed.tip}`}
      stage={
        <div className="absolute inset-x-0 bottom-1 mx-auto w-[6.6rem] lg:bottom-3 lg:w-32">
          <GiftBox state={shut ? "peek" : "open"}>
            {!shut && deed && <motion.span key={deed.id} initial={{ y: 20, scale: 0.4 }} animate={{ y: -36, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} className="absolute inset-x-0 top-[34%] text-center text-[2.7rem] leading-none">{deed.emoji}</motion.span>}
          </GiftBox>
        </div>
      }
    >
      <Press onClick={draw}>{deed ? "Өөрийг харах" : "Хайрцгийг онгойлгох"}</Press>
    </Frame>
  );
}

const Pupil = ({ x, y, on }: { x: number; y: number; on: boolean }) => (
  <g transform={`translate(${x} ${y})`} style={{ transition: "opacity .3s" }} opacity={on ? 1 : 0.35}>
    <circle r="7.5" fill={on ? "#C8FF3D" : "#8C86A8"} {...ink} strokeWidth="1.8" />
    <circle cx="-2.6" cy="-1" r="1.1" fill="#1B1230" /><circle cx="2.6" cy="-1" r="1.1" fill="#1B1230" />
    <path d={on ? "M-2.4 2.2 Q0 4.6 2.4 2.2" : "M-2 3 H2"} fill="none" stroke="#1B1230" strokeWidth="1.3" strokeLinecap="round" />
  </g>
);

/** Анги: who leads the ranking of the classes? */
function Classes() {
  const [answer, setAnswer] = useState<"A" | "B" | null>(null);
  const rows = [{ name: "А", y: 41, on: 1 }, { name: "Б", y: 107, on: 10 }];
  return (
    <Frame
      words={
        answer === null ? "А ангийн нэг сурагч 10 quest хийжээ. Б ангийн арван сурагч нэг нэгийг. Аль нь тэргүүлэх вэ?"
        : answer === "B" ? "Зөв! Хэдэн хүн оролцсоныг тоолдог. Ганц баатар биш, бүх анги хэрэгтэй."
        : "Нэг хүн ангиа түрүүлүүлж чаддаггүй юм. А-д 1, Б-д 10 хүн тоологдоно."
      }
      stage={
        <svg viewBox="0 0 136 136" className="h-full w-full">
          {rows.map((r) => (
            <g key={r.name}>
              <text x="14" y={r.y + 7} textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff" className="font-display">{r.name}</text>
              {Array.from({ length: 10 }, (_, i) => <Pupil key={i} x={36 + (i % 5) * 18.5} y={r.y - 9 + Math.floor(i / 5) * 18.5} on={i < r.on} />)}
              {answer && <text x="126" y={r.y - 23} textAnchor="end" fontSize="13" fontWeight="800" fill={r.on > 1 ? "#C8FF3D" : "#B9B3D3"} className="font-display">{r.on} хүн</text>}
            </g>
          ))}
          <path d="M8 66 H128" stroke="#3B3363" strokeWidth="2" />
        </svg>
      }
    >
      <Press on={answer === "A"} onClick={() => setAnswer("A")}>А анги</Press>
      <Press on={answer === "B"} onClick={() => setAnswer("B")}>Б анги</Press>
    </Frame>
  );
}

/** Хос: the animal that two people bring up */
function Pet() {
  const [at, setAt] = useState(0);
  const now = PET[at];
  return (
    <Frame
      words={now.words}
      stage={
        <>
          <Hop at={at} className="absolute inset-x-0 bottom-1 flex justify-center lg:bottom-3"><PetArt kind="fox" stage={at} size={at ? 118 : 104} /></Hop>
          <span className="absolute right-2.5 top-2 font-display text-[13px] font-extrabold tnum">{now.days} өдөр</span>
        </>
      }
    >
      <Press onClick={() => setAt((n) => (n + 1) % PET.length)}>{at === PET.length - 1 && <RotateCcw {...icon} />} {now.next}</Press>
    </Frame>
  );
}

const NTH = ["", "1 дэх", "2 дахь", "3 дахь", "4 дэх", "5 дахь", "6 дахь"];

/** Өдөр бүр: seven days in a row */
function Week() {
  const [days, setDays] = useState(0);
  const all = days === GIFTS.length;
  return (
    <Frame
      words={
        days === 0 ? "Өдөр бүр нүүр хуудаснаас бэлгээ авна. Дараалсан өдөр олон байх тусам бэлэг томорно."
        : all ? `Долоо хоног дараалан! Энэ өдөр ${GIFTS[6]} coin. Нийт ${GIFTS.reduce((a, b) => a + b)} coin боллоо.`
        : `${NTH[days]} өдөр: ${GIFTS[days - 1]} coin.${days === 6 ? " Маргааш том бэлэгтэй өдөр шүү." : " Маргааш бас ирээрэй."}`
      }
      stage={
        <div className="absolute left-1/2 top-1/2">
          {/* Six small days around the big one */}
          {GIFTS.map((_, i) => {
            const size = i === 6 ? 54 : 31;
            const turn = (i * Math.PI) / 3 - Math.PI / 2;
            return (
              <motion.span
                key={i}
                animate={i < days ? { scale: [0.6, 1.25, 1] } : { scale: 1 }}
                transition={{ duration: 0.35 }}
                className={`absolute block transition-[filter,opacity] duration-300 ${i < days ? "" : "opacity-30 grayscale"}`}
                style={{ left: (i === 6 ? 0 : Math.cos(turn) * 48) - size / 2, top: (i === 6 ? 0 : Math.sin(turn) * 48) - size / 2 }}
              >
                <Sticker of="daily" size={size} />
              </motion.span>
            );
          })}
        </div>
      }
    >
      <Press onClick={() => setDays(all ? 0 : days + 1)}>{all ? <><RotateCcw {...icon} /> Эхнээс нь</> : "Бэлгээ авах"}</Press>
    </Frame>
  );
}

const FRAMES = SHOP_ITEMS.filter((i) => i.itemType === "AVATAR_FRAME" && i.price > 0 && !i.value.startsWith("pair-"));

/** Coin зарцуулах: the marmot in front of the mirror */
function Frames() {
  const [at, setAt] = useState(1);
  const frame = FRAMES[at % FRAMES.length];
  return (
    <Frame
      words={`${frame.name}, ${frame.price.toLocaleString("en-US")} coin. ${frame.description}. Дэлгүүрт авахаасаа өмнө өмсөж үзнэ.`}
      stage={
        <Hop at={at} className="flex h-full items-center justify-center">
          <AvatarFrame value={frame.value} size={86}>
            <svg viewBox="20 14 80 80" className="h-full w-full bg-[#6E4BE8]"><Marmot mood={at % 3 === 2 ? "puzzled" : "happy"} /></svg>
          </AvatarFrame>
        </Hop>
      }
    >
      <Press onClick={() => setAt((n) => n + 1)}>Өөрийг өмсгөх</Press>
    </Frame>
  );
}

const HANDS = [{ icon: HandFist, name: "Чулуу" }, { icon: Hand, name: "Даавуу" }, { icon: Scissors, name: "Хайч" }];
const hand = { size: 46, strokeWidth: 1.9 } as const;

/** Тоглоом: he never shows scissors, so whoever watches him wins */
function Rps() {
  const [round, setRound] = useState<{ n: number; me: number; he: number } | null>(null);
  const play = (me: number) => setRound((r) => ({ n: (r?.n ?? 0) + 1, me, he: Math.random() < 0.5 ? 0 : 1 }));
  const result = round && (round.me - round.he + 3) % 3;
  const Mine = round && HANDS[round.me].icon;
  const His = round && HANDS[round.he].icon;
  return (
    <Frame
      words={
        !round ? "Мэргэнийг хож! Энд дэнчин байхгүй. Найзтайгаа бол 5-50 coin тавьж болно."
        : `${["Тэнцлээ.", "Чи хожлоо!", "Мэргэн хожлоо."][result!]} ${round.n % 4 ? `Тэр «${HANDS[round.he].name}» гаргалаа.` : "Нууц хэлье: тэр хайч гаргадаггүй. Үсчинд нэг очоод айчихсан."}`
      }
      stage={
        <div className="flex h-full items-end justify-between px-2 lg:justify-center lg:gap-8">
          <Hop at={`${round?.n}m`} className="mb-6">{Mine ? <Mine {...hand} className={result === 1 ? "text-[#C8FF3D]" : ""} /> : <span className="block pl-2 font-display text-5xl font-black">?</span>}</Hop>
          <div className="w-[4.4rem] flex-shrink-0 lg:w-24">
            <Hop at={`${round?.n}h`} className="flex h-9 items-end justify-center">{His && <His {...hand} size={34} className={result === 2 ? "text-[#C8FF3D]" : ""} />}</Hop>
            <svg viewBox="24 14 72 101" className="block w-full"><Marmot mood={result === 1 ? "puzzled" : "happy"} /></svg>
          </div>
        </div>
      }
    >
      {HANDS.map((h, i) => <Press key={h.name} label={h.name} onClick={() => play(i)}><h.icon {...icon} size={22} /></Press>)}
    </Frame>
  );
}

const FOG = [[20, 30, 40], [64, 18, 44], [112, 34, 42], [28, 78, 44], [78, 70, 48], [122, 86, 40], [48, 118, 42], [98, 122, 44]];

/** Газрын зураг: a quest lifts the fog */
function Fog() {
  const [clear, setClear] = useState(false);
  const soft = useId().replace(/:/g, "");
  return (
    <Frame
      words={clear ? "Манан 1 цаг арилна. Байршлаа харуулсан багийнхан чинь энд гарч ирнэ." : "Газрын зураг манантай. Багийнхан хаана байгааг харахын тулд нэг quest батлуул."}
      stage={
        <svg viewBox="0 0 136 136" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <rect x="-80" width="300" height="136" fill="#241D42" />
          <g fill="#352B5E">{[[-66, 8], [-20, 8], [8, 8], [54, 8], [98, 8], [146, 8], [-66, 56], [-20, 56], [8, 56], [98, 56], [146, 56], [-20, 104], [54, 104], [98, 104], [146, 104]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="36" height="28" rx="4" />)}</g>
          <rect x="54" y="56" width="36" height="28" rx="4" fill="#1F6B4F" />
          <path d="M-80 98 C-20 84 30 104 60 96 C90 88 120 100 220 92" fill="none" stroke="#2F6FD0" strokeWidth="7" />
          {[{ x: 32, y: 46, c: "#3DD9FF" }, { x: 98, y: 62, c: "#FF8A3D" }, { x: 66, y: 112, c: "#C8FF3D" }].map((p, i) => (
            <g key={i} style={{ transform: clear ? "none" : "translateY(-14px)", opacity: clear ? 1 : 0, transition: `transform .45s cubic-bezier(.34,1.45,.64,1) ${0.25 + i * 0.12}s, opacity .2s ${clear ? 0.25 + i * 0.12 : 0}s` }}>
              <path d={`M${p.x} ${p.y} l-6 -9 h12 Z`} fill={p.c} {...ink} strokeWidth="2" />
              <circle cx={p.x} cy={p.y - 18} r="12" fill={p.c} {...ink} strokeWidth="2" />
              <circle cx={p.x - 4} cy={p.y - 20} r="1.7" fill="#1B1230" /><circle cx={p.x + 4} cy={p.y - 20} r="1.7" fill="#1B1230" />
              <path d={`M${p.x - 4} ${p.y - 15} q4 4 8 0`} fill="none" stroke="#1B1230" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ))}
          <filter id={soft} x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="6" /></filter>
          <g filter={`url(#${soft})`}>
            {FOG.map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? "#8F8AB8" : "#D6D4EA"} opacity={clear ? 0 : 0.9} style={{ transform: clear ? `translateX(${x < 68 ? -46 : 46}px)` : "none", transition: "transform .8s cubic-bezier(.16,1,.3,1), opacity .7s" }} />
            ))}
          </g>
          {/* Somebody is in there */}
          <g fill="#1B1230" style={{ opacity: clear ? 0 : 1, transition: "opacity .2s" }}>
            {[[32, 34], [98, 50], [66, 100]].map(([x, y], i) => (
              <g key={x} className="pet-blink" style={{ animationDelay: `${-i * 1.3}s` }}><circle cx={x - 5} cy={y} r="3" /><circle cx={x + 5} cy={y} r="3" /></g>
            ))}
          </g>
        </svg>
      }
    >
      <Press onClick={() => setClear(!clear)}>{clear ? <><RotateCcw {...icon} /> Манантуулах</> : <><Check {...icon} /> Quest батлуулах</>}</Press>
    </Frame>
  );
}

/** Утсандаа суулгах: the picture lands between the other apps */
function Phone() {
  const [there, setThere] = useState(false);
  return (
    <Frame
      words={there ? "Болчихлоо! Одоо апп шиг бүтэн дэлгэцээр нээгдэнэ. Өглөө, оройн сануулга ч ирж чадна." : "App Store, Play Store хэрэггүй. Хөтчөөсөө нүүр дэлгэцэндээ нэмэхэд болно."}
      stage={
        <svg viewBox="0 0 136 136" className="h-full w-full overflow-visible">
          <rect x="24" y="10" width="88" height="150" rx="16" fill="#0B0A12" {...ink} strokeWidth="3" />
          <rect x="29" y="15" width="78" height="140" rx="12" fill="#5A3FC0" />
          <path d="M29 90 C50 74 80 104 107 82 V136 H29Z" fill="#7C5CF0" />
          <rect x="56" y="19" width="24" height="6" rx="3" fill="#0B0A12" />
          {[["#3DD9FF", 36, 34], ["#FF8A3D", 60, 34], ["#3DE394", 84, 34], ["#FF7AB2", 36, 60], ["#FFC83D", 84, 60], ["#F1EFF9", 36, 86], ["#FF4D5E", 60, 86], ["#9B7BFF", 84, 86]].map(([c, x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="17" height="17" rx="5" fill={c as string} opacity=".85" />)}
          <rect x="60.500" y="60.500" width="16" height="16" rx="5" fill="none" stroke="#fff" strokeWidth="1.500" strokeDasharray="3 3" opacity={there ? 0 : 0.8} />
          <motion.g initial={false} animate={there ? { y: [-90, 0, -5, 0], scale: [2.2, 1, 1.12, 1], opacity: 1 } : { y: -90, scale: 2.2, opacity: 0 }} transition={{ duration: there ? 0.6 : 0.15, times: there ? [0, 0.55, 0.78, 1] : undefined }} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <image href="/icons/icon-96.png" x="57" y="57" width="23" height="23" />
          </motion.g>
        </svg>
      }
    >
      <Press onClick={() => setThere(!there)}>{there ? <><RotateCcw {...icon} /> Дахин үзэх</> : "Нүүр дэлгэцэнд нэмэх"}</Press>
    </Frame>
  );
}

const WHO = [
  { name: "Баг", words: "Багийн quest-ийн зургийг багийнхан чинь илгээмэгц харж, санал өгнө.", sees: true },
  { name: "Найз", words: "Найз чинь батлагдсаны дараа л харна. Ангийн, гэр бүлийн зургийг бол харахгүй.", sees: true },
  { name: "Танихгүй", words: "Танихгүй хүн зургийг чинь харахгүй. Зөвхөн нэр, түвшинг чинь харна.", sees: false },
];

/** Нууцлал: who sees my photo */
function Eyes() {
  const [at, setAt] = useState(0);
  const who = WHO[at];
  return (
    <Frame
      words={who.words}
      stage={
        <div className="flex h-full items-center justify-center">
          <div className="relative rotate-2 rounded-lg bg-white p-1.5 pb-4 shadow-lg">
            <svg viewBox="0 0 120 120" className="block w-[6.1rem] rounded-[5px] max-[359px]:w-[5.2rem] transition-[filter] duration-300 lg:w-32" style={{ background: "linear-gradient(#2F8BF0, #9BD8FF)", filter: who.sees ? "none" : "blur(9px) saturate(.4)" }}>
              <path d="M0 92 C30 80 70 98 120 84 V120 H0Z" fill="#3DE394" /><circle cx="98" cy="24" r="12" fill="#FFF3B8" />
              <g transform="translate(14 22) scale(.76)"><Marmot mood="happy" wave /></g>
            </svg>
            {!who.sees && <Hop at={at} className="absolute inset-0 flex items-center justify-center pb-2"><Sticker of="privacy" size={62} /></Hop>}
          </div>
        </div>
      }
    >
      {WHO.map((w, i) => <Press key={w.name} on={i === at} onClick={() => setAt(i)}>{w.name}</Press>)}
    </Frame>
  );
}

const TOYS: Partial<Record<Chapter["icon"], React.ComponentType>> = {
  start: Cards,
  quest: Weather,
  photo: Votes,
  boss: Fight,
  team: Secret,
  class: Classes,
  pair: Pet,
  daily: Week,
  coins: Frames,
  games: Rps,
  map: Fog,
  phone: Phone,
  privacy: Eyes,
};

/** A small toy that shows what a chapter of the help page tells. Nothing is won or stored here. */
export default function Toy({ of }: { of: Chapter["icon"] }) {
  const Play = TOYS[of];
  return Play ? <MotionConfig reducedMotion="user"><Play /></MotionConfig> : null;
}
