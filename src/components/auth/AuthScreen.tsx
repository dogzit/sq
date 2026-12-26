"use client";

import { createContext, useContext, useId, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Eye, EyeOff, Timer } from "lucide-react";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import PillarIcon from "@/components/PillarIcon";
import { PILLAR_INFO, type Pillar } from "@/lib/pillars";

const HideBoss = createContext<(hide: boolean) => void>(() => {});

/** Three quests of the pool, to show what waits behind the form */
const QUESTS: { pillar: Pillar; emoji: string; title: string; text: string; minutes: number; tilt: string }[] = [
  { pillar: "CREATE", emoji: "🥁", title: "Хуруун бит", text: "Ширээ, алга, хоолойгоороо 30 секундийн бит хий.", minutes: 10, tilt: "-rotate-6 translate-y-3" },
  { pillar: "CONNECT", emoji: "🌃", title: "Гэрэлгүй орой", text: "Дэлгэц, гэрлээ унтраагаад гар чийдэнтэй түүх ярь.", minutes: 30, tilt: "rotate-1" },
  { pillar: "MOVE", emoji: "🪜", title: "500 шат", text: "Өнөөдөр нийтдээ 500 шат өгс.", minutes: 40, tilt: "rotate-[8deg] translate-y-4" },
];

/** Beside the form on a wide screen, which would be empty there */
function Welcome() {
  return (
    <div className="sticky top-[16dvh] hidden self-start lg:block">
      <p className="max-w-xl font-display text-5xl font-black leading-[1.05] [text-shadow:0_4px_24px_rgba(0,0,0,.45)] [text-wrap:balance] xl:text-[3.75rem]">Утсаа тавь. Найзуудтайгаа боссыг ял.</p>
      <ul className="mt-10 flex" aria-hidden="true">
        {QUESTS.map((q, i) => (
          <motion.li
            key={q.title}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 210, damping: 20, delay: 0.1 + i * 0.08 }}
            className={`relative w-[13rem] flex-shrink-0 ${i ? "-ml-4 xl:-ml-2" : ""} ${i === 1 ? "z-10" : ""} ${i === 2 ? "max-xl:hidden" : ""}`}
          >
            <div data-pillar={q.pillar} className={`pillar-solid relative flex h-[16.5rem] flex-col overflow-hidden rounded-[1.75rem] p-5 shadow-[0_24px_50px_-20px_rgba(0,0,0,.7)] ${q.tilt}`}>
              <PillarIcon pillar={q.pillar} size={190} strokeWidth={1.4} className="absolute -bottom-10 -right-10 opacity-[0.13]" />
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold"><PillarIcon pillar={q.pillar} size={17} /> {PILLAR_INFO[q.pillar].mn}</span>
              <span className="mt-4 text-[2.6rem] leading-none">{q.emoji}</span>
              <span className="mt-3 font-display text-[1.15rem] font-extrabold leading-[1.15]">{q.title}</span>
              <span className="mt-1.5 text-sm font-medium leading-snug">{q.text}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-3 font-display text-[13px] font-bold tnum"><Timer size={16} /> {q.minutes} мин</span>
            </div>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/** Sign-in pages: the boss looks over the form, and ducks while a password is typed. */
export default function AuthScreen({ title, lead, children, footer, welcome = true }: {
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** False where there is nothing to look forward to, such as a closed account */
  welcome?: boolean;
}) {
  const [hidden, setHidden] = useState(false);
  return (
    <HideBoss.Provider value={setHidden}>
      <CityScene moon={false} tree="tall" className="dark min-h-app text-[#F1EFF9]">
        <div className={`mx-auto flex min-h-app max-w-md flex-col px-5 pb-8 ${welcome ? "lg:max-w-6xl lg:px-10" : ""}`}>
          <header className="flex h-16 items-center justify-between">
            <Link href="/?lang=mn" className="flex h-11 items-center font-display text-xl font-extrabold">SideQuest</Link>
            <Link href="/help" className="flex h-11 items-center text-sm font-semibold">Тусламж</Link>
          </header>
          <div className={`my-auto ${welcome ? "lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-center lg:gap-12" : ""}`}>
            {welcome && <Welcome />}
            <div>
              <div className="relative h-32 overflow-hidden" aria-hidden="true">
                <motion.div
                  className="absolute left-1/2 top-2 w-32 -translate-x-1/2"
                  initial={{ y: 130 }}
                  animate={{ y: hidden ? 130 : 0 }}
                  transition={{ type: "spring", stiffness: 230, damping: 21, delay: hidden ? 0 : 0.15 }}
                >
                  <Boss id="SCROLL" className="w-full" />
                </motion.div>
              </div>
              <main className="rounded-3xl bg-[#161422] p-6 shadow-2xl">
                <h1 className="font-display text-2xl font-extrabold leading-tight">{title}</h1>
                {lead && <p className="mt-1.5 text-[15px] leading-snug text-[#C9C4DC]">{lead}</p>}
                <div className="mt-6">{children}</div>
                {footer && <div className="mt-4 border-t border-[#2A263C] pt-3 text-center text-[15px]">{footer}</div>}
              </main>
            </div>
          </div>
        </div>
      </CityScene>
    </HideBoss.Provider>
  );
}

export function Field({ label, hint, type = "text", ...props }: { label: string; hint?: string } & React.ComponentProps<"input">) {
  const id = useId();
  const hide = useContext(HideBoss);
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={secret && shown ? "text" : type}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...props}
          onFocus={() => secret && hide(true)}
          onBlur={() => secret && hide(false)}
          className={`h-13 w-full rounded-xl border border-[#3A3552] bg-[#0B0A12] px-4 text-base placeholder:text-[#8E88A6] focus:border-[#C8FF3D] focus:outline-none focus:ring-2 focus:ring-[#C8FF3D]/40 ${secret ? "pr-13" : ""}`}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? "Нууц үг нуух" : "Нууц үг харах"}
            className="absolute right-0 top-0 flex h-13 w-13 items-center justify-center text-[#A09AB8]"
          >
            {shown ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-[#A09AB8]">{hint}</p>}
    </div>
  );
}

/** One real input behind six boxes, so paste and the phone's code suggestion both work. */
export function CodeInput({ value, onChange, disabled }: { value: string; onChange: (code: string) => void; disabled?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="6 оронтой код"
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="flex justify-between gap-2" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className={`flex h-14 flex-1 items-center justify-center rounded-xl border-2 bg-[#0B0A12] font-display text-2xl font-bold ${focused && i === Math.min(value.length, 5) ? "border-[#C8FF3D]" : "border-[#3A3552]"}`}
          >
            {value[i] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
}
