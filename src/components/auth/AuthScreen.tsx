"use client";

import { createContext, useContext, useId, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";

const HideBoss = createContext<(hide: boolean) => void>(() => {});

/** Sign-in pages: the boss looks over the form, and ducks while a password is typed. */
export default function AuthScreen({ title, lead, children, footer }: { title: string; lead?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  const [hidden, setHidden] = useState(false);
  return (
    <HideBoss.Provider value={setHidden}>
      <CityScene moon={false} className="dark min-h-dvh text-[#F1EFF9]">
        <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8">
          <header className="flex h-16 items-center justify-between">
            <Link href="/?lang=mn" className="flex h-11 items-center font-display text-xl font-extrabold">SideQuest</Link>
            <Link href="/help" className="flex h-11 items-center text-sm font-semibold">Тусламж</Link>
          </header>
          <div className="my-auto">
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
