"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, CalendarCheck, Camera, ChevronDown, Coins, Gamepad2, Heart, LifeBuoy, MapPin, Rocket, School, Search, ShieldCheck, Skull, Smartphone, Users, X, Zap,
} from "lucide-react";
import Boss from "@/components/boss/Boss";
import SectionList from "@/components/SectionList";
import { GUIDE, type Answer, type Chapter } from "@/lib/guide";

const ICONS: Record<Chapter["icon"], typeof Zap> = {
  start: Rocket,
  quest: Zap,
  photo: Camera,
  boss: Skull,
  team: Users,
  class: School,
  daily: CalendarCheck,
  coins: Coins,
  games: Gamepad2,
  map: MapPin,
  phone: Smartphone,
  privacy: ShieldCheck,
  trouble: LifeBuoy,
  pair: Heart,
};

const textOf = (chapter: Chapter, x: Answer) => `${chapter.title} ${x.q} ${x.a.join(" ")} ${x.words ?? ""}`.toLowerCase();

export default function Guide() {
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const chapters = useMemo(
    () =>
      GUIDE.map((c) => ({ ...c, answers: c.answers.filter((x) => words.every((w) => textOf(c, x).includes(w))) })).filter((c) => c.answers.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query],
  );

  return (
    <div className="min-h-dvh pb-20">
      <header className="mx-auto max-w-2xl px-4 pt-3 lg:max-w-6xl lg:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex h-11 items-center font-display text-lg font-black">SIDEQUEST</Link>
          <Link href="/impact" className="flex h-11 items-center text-sm font-semibold">Үр дүн</Link>
        </div>
        <div className="mt-4 flex items-end justify-between gap-2">
          <h1 className="pb-4 font-display text-4xl font-black leading-[1.05] lg:pb-7 lg:text-6xl">Юу мэдмээр байна?</h1>
          <Boss id="PING" className="h-28 w-28 flex-shrink-0 lg:h-44 lg:w-44" />
        </div>
      </header>

      <div className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14 lg:px-8">
        <SectionList label="Бүлгүүд" sections={chapters.map((c) => ({ id: c.id, title: c.title, icon: ICONS[c.icon] }))} />

        <div className="min-w-0">
          <div data-floor className="sticky top-0 z-20 bg-background/95 px-4 pb-3 pt-3 lg:px-0">
            <label className="mx-auto flex h-14 max-w-2xl items-center gap-3 lg:max-w-none rounded-2xl border border-border bg-secondary px-4 focus-within:border-volt">
              <Search size={21} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="streak, зураг, iPhone..."
                aria-label="Тусламжаас хайх"
                className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button onClick={() => setQuery("")} aria-label="Хайлт арилгах" className="-mr-2 flex h-11 w-11 items-center justify-center">
                  <X size={20} aria-hidden="true" />
                </button>
              )}
            </label>
          </div>

          <main className="mx-auto max-w-2xl px-4 lg:max-w-none lg:px-0">
            {!searching && (
              <nav aria-label="Бүлгүүд" className="mb-4 mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:hidden">
                {GUIDE.map((c) => {
                  const Icon = ICONS[c.icon];
                  return (
                    <a key={c.id} href={`#${c.id}`} className="press flex min-h-[4.75rem] flex-col justify-between rounded-2xl bg-secondary p-3 text-sm font-semibold leading-tight">
                      <Icon size={21} className="text-volt" aria-hidden="true" /> {c.title}
                    </a>
                  );
                })}
              </nav>
            )}

            {chapters.length === 0 && (
              <p className="py-14 text-center text-muted-foreground" role="status">Ийм зүйл олдсонгүй. Өөр үгээр хайгаад үзээрэй.</p>
            )}

            {chapters.map((c) => (
              <section key={c.id} id={c.id} className="scroll-mt-24 pt-8 lg:pt-6 lg:pb-6">
                <h2 className="mb-1 font-display text-2xl font-extrabold">{c.title}</h2>
                {c.answers.map((x) => (
                  <details key={`${x.q}-${searching}`} open={searching} className="group border-b border-border last:border-0">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold leading-snug [&::-webkit-details-marker]:hidden">
                      {x.q}
                      <ChevronDown size={20} className="flex-shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="max-w-[62ch] space-y-3 pb-5 leading-relaxed text-muted-foreground">
                      {x.a.map((p) => <p key={p}>{p}</p>)}
                      {x.link && (
                        <Link href={x.link.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-volt">
                          {x.link.label} <ArrowRight size={17} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </details>
                ))}
              </section>
            ))}

            <Link href="/dashboard" className="btn-game mt-12 w-full !py-4 text-base lg:w-auto lg:!px-8">Тоглох руугаа буцах</Link>
          </main>
        </div>
      </div>
    </div>
  );
}
