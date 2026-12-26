"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useInView } from "framer-motion";
import {
  ArrowRight, CalendarCheck, Camera, ChevronDown, Coins, Gamepad2, Heart, LifeBuoy, Mail, MapPin, Rocket, School, Search, ShieldCheck, Skull, Smartphone, Users, X, Zap,
} from "lucide-react";
import BackButton from "@/components/BackButton";
import SectionList from "@/components/SectionList";
import Marmot from "@/components/help/Marmot";
import MarmotHill, { Burrow, Said } from "@/components/help/MarmotHill";
import Sticker from "@/components/help/Sticker";
import { GUIDE, type Answer, type Chapter } from "@/lib/guide";
import { marked, searchGuide, type Found } from "@/lib/guide-search";
import { dugFor, foundWords } from "@/lib/help-talk";
import { jump, jumpTo } from "@/lib/jump";
import { CONTACT_EMAIL } from "@/lib/legal";

const Toy = dynamic(() => import("@/components/help/Toys"), { ssr: false });
const Shagai = dynamic(() => import("@/components/help/Shagai"), { ssr: false });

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

/** Every answer has an address of its own */
const PLACE = new Map(GUIDE.flatMap((c) => c.answers.map((x, i) => [x, `${c.id}-${i + 1}`] as const)));
const mail = (about = "") => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`SIDEQUEST: ${about || "асуулт"}`)}`;

const Marked = ({ text, look }: { text: string; look: string }) =>
  look ? marked(text, look).map((p, i) => (p.hit ? <mark key={i} className="rounded-[4px] bg-volt/35 text-foreground">{p.text}</mark> : p.text)) : text;

function Question({ x, look }: { x: Answer; look: string }) {
  const place = PLACE.get(x)!;
  return (
    <details id={place} open={!!look} className="group scroll-mt-[calc(6rem+env(safe-area-inset-top))] border-b border-border last:border-0">
      {/* The address remembers the open answer: whoever follows its link and comes back finds it open */}
      <summary onClick={() => window.history.replaceState(null, "", `#${place}`)} className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold leading-snug [&::-webkit-details-marker]:hidden">
        <span><Marked text={x.q} look={look} /></span>
        <ChevronDown size={20} className="flex-shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="max-w-[62ch] space-y-3 pb-5 leading-relaxed text-muted-foreground">
        {x.a.map((p) => <p key={p}><Marked text={p} look={look} /></p>)}
        {x.link && (
          <Link href={x.link.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-volt">
            {x.link.label} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
      </div>
    </details>
  );
}

/** The toy of a chapter comes when somebody gets near. Its room is kept free until then, so nothing moves. */
function ToyPlace({ of }: { of: Chapter["icon"] }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: "600px 0px" });
  return (
    <div ref={ref} className="mb-2 mt-3 min-h-[14.1rem] lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:m-0 lg:min-h-[21.9rem] lg:self-start">
      {near && <Toy of={of} />}
    </div>
  );
}

/** What the marmot found, or what he dug up instead */
function Result({ query, found, onClear }: { query: string; found: Found; onClear: () => void }) {
  if (found.count)
    return (
      <p className="flex items-center gap-3 pt-2 text-[15px] font-semibold" role="status">
        <svg viewBox="20 12 80 72" className="h-12 w-[3.3rem] flex-shrink-0" aria-hidden="true"><Marmot mood={found.near ? "puzzled" : "happy"} lamp /></svg>
        {foundWords(found.count, found.near)}
      </p>
    );
  const dug = dugFor(query);
  return (
    <div className="mx-auto max-w-sm py-8 text-center">
      <div className="mx-auto w-56">
        <Burrow up snow={false} enter>
          <Marmot mood="puzzled" lamp><text textAnchor="middle" fontSize="38" y="8" className="frame-sway">{dug.emoji}</text></Marmot>
        </Burrow>
      </div>
      <p className="mt-4 text-lg font-semibold leading-snug [text-wrap:balance]" role="status"><Said>{dug.words}</Said></p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <button onClick={onClear} className="btn-game">Хайлтаа арилгах</button>
        {CONTACT_EMAIL && <a href={mail(query)} className="btn-game-outline">Биднээс асуух</a>}
      </div>
    </div>
  );
}

export default function Guide() {
  const [query, setQuery] = useState("");
  /** The bones are fetched with the first throw */
  const [bones, setBones] = useState<"never" | "open" | "shut">("never");
  const found = useMemo(() => searchGuide(query), [query]);
  const searching = query.trim() !== "";
  const bar = useRef<HTMLDivElement>(null);
  const barSeen = useInView(bar, { initial: true });

  // Somebody comes back from the link of an answer, or got the address of one
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (!(target instanceof HTMLDetailsElement)) return;
    target.open = true;
    target.scrollIntoView();
  }, []);

  /** The bones picked a question: there it is, with its answer open */
  function show(x: Answer) {
    setBones("shut");
    setQuery("");
    // After the sheet gave the focus back
    setTimeout(() => {
      const target = document.getElementById(PLACE.get(x)!) as HTMLDetailsElement;
      target.open = true;
      jumpTo(target.id, "center");
    }, 80);
  }

  return (
    <div className="min-h-app pb-20">
      <header>
        <MarmotHill
          small={searching}
          title="Юу мэдмээр байна?"
          bar={
            <div ref={bar} className="flex h-14 items-center justify-between px-4 lg:h-16 lg:px-10">
              <div className="flex items-center gap-1">
                <BackButton />
                <Link href="/" className="flex h-11 items-center font-display text-lg font-black">SIDEQUEST</Link>
              </div>
              <Link href="/impact" className="flex h-11 items-center text-sm font-semibold">Үр дүн</Link>
            </div>
          }
        />
      </header>

      <div className="lg:mx-auto lg:mt-6 lg:grid lg:max-w-6xl lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14 lg:px-8">
        <SectionList label="Бүлгүүд" sections={found.chapters.map((c) => ({ id: c.id, title: c.title, icon: ICONS[c.icon] }))} />

        <div className="min-w-0">
          <div data-floor className="sticky top-[env(safe-area-inset-top)] z-20 bg-background px-4 py-3 lg:px-0">
            <div className="mx-auto flex max-w-2xl items-center lg:max-w-none">
              {/* The way back comes along when the top of the page is gone */}
              <div inert={barSeen} className={`flex-shrink-0 overflow-hidden transition-[width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${barSeen ? "w-0 opacity-0" : "w-11 opacity-100"}`}>
                <BackButton className="!ml-0" />
              </div>
              <label className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-border bg-secondary px-4 focus-within:border-volt">
                <Search size={21} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="зураг, streak, nuuts ug"
                  aria-label="Тусламжаас хайх"
                  autoCapitalize="none"
                  autoCorrect="off"
                  enterKeyHint="search"
                  className="h-full min-w-0 flex-1 bg-transparent text-base !outline-none placeholder:text-muted-foreground"
                />
                {query && (
                  <button onClick={() => setQuery("")} aria-label="Хайлт арилгах" className="-mr-2 flex h-11 w-11 items-center justify-center">
                    <X size={20} aria-hidden="true" />
                  </button>
                )}
              </label>
              <button onClick={() => setBones("open")} className="press ml-3 hidden h-14 flex-shrink-0 items-center gap-2.5 rounded-2xl bg-[#6E4BE8] pl-3 pr-5 font-semibold text-white lg:flex">
                <Sticker of="shagai" size={34} /> Шагай хаях
              </button>
            </div>
          </div>

          <main className="mx-auto max-w-2xl px-4 lg:max-w-none lg:px-0">
            {searching ? (
              <Result query={query} found={found} onClear={() => setQuery("")} />
            ) : (
              <nav aria-label="Бүлгүүд" className="mb-4 mt-1 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:hidden">
                {GUIDE.map((c) => (
                  <a key={c.id} href={`#${c.id}`} onClick={jump} className="press group flex min-h-[6.25rem] flex-col justify-between gap-1.5 rounded-2xl bg-secondary p-3 text-sm font-semibold leading-tight">
                    <Sticker of={c.icon} size={40} className="transition-transform duration-200 group-hover:-rotate-6 group-active:rotate-12" /> {c.title}
                  </a>
                ))}
                <button onClick={() => setBones("open")} className="press group flex min-h-[6.25rem] flex-col justify-between gap-1.5 rounded-2xl bg-[#6E4BE8] p-3 text-left text-sm font-semibold leading-tight text-white">
                  <Sticker of="shagai" size={40} className="transition-transform duration-200 group-hover:-rotate-6 group-active:rotate-12" /> Шагай хаях
                </button>
              </nav>
            )}

            {found.chapters.map((c) => (
              <section key={c.id} id={c.id} tabIndex={-1} className={`scroll-mt-[calc(5rem+env(safe-area-inset-top))] pt-8 outline-none lg:pb-6 lg:pt-6 ${searching || c.icon === "trouble" ? "" : "lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr] lg:gap-x-10"}`}>
                <h2 className="mb-1 flex items-center gap-3 font-display text-2xl font-extrabold">
                  <Sticker of={c.icon} size={44} /> {c.title}
                </h2>
                {!searching && c.icon !== "trouble" && <ToyPlace of={c.icon} />}
                <div>{c.answers.map((x) => <Question key={`${x.q}-${searching}`} x={x} look={searching ? found.look : ""} />)}</div>
              </section>
            ))}

            {!searching && (
              <section className="relative mt-12 overflow-hidden rounded-3xl bg-secondary p-5 pr-[8.5rem] lg:p-8 lg:pr-60">
                <h2 className="font-display text-2xl font-extrabold leading-tight">Хариултаа олсонгүй юу?</h2>
                <p className="mt-2 leading-relaxed text-muted-foreground">Бидэнд бич. Хүн уншаад хариулна.</p>
                {CONTACT_EMAIL && <a href={mail()} className="btn-game mt-4 !inline-flex items-center gap-2"><Mail size={18} aria-hidden="true" /> Имэйл бичих</a>}
                <svg viewBox="10 10 110 120" className="absolute -bottom-1 right-2 w-32 lg:right-8 lg:w-44" aria-hidden="true"><Marmot wave mood="happy" /></svg>
              </section>
            )}

            <Link href="/dashboard" className="btn-game-outline mt-6 w-full !py-4 text-center text-base lg:w-auto lg:!px-8">Тоглох руугаа буцах</Link>
          </main>
        </div>
      </div>
      {bones !== "never" && <Shagai open={bones === "open"} onClose={() => setBones("shut")} onAsk={show} />}
    </div>
  );
}
