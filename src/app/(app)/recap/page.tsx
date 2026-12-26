"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import QuestsNext from "@/components/QuestsNext";
import PhotoWall, { photoTitle, type WallPhoto } from "@/components/recap/PhotoWall";
import StoryCard from "@/components/recap/StoryCard";
import MediaThumb from "@/components/MediaThumb";
import Sheet from "@/components/Sheet";
import TopBar from "@/components/TopBar";
import { bossOfWeek } from "@/lib/bosses";
import { thumb } from "@/lib/media-url";
import { mongoliaMonthKey, mongoliaWeekKey, shiftMonth } from "@/lib/mongolia-time";
import { MAX_PHOTOS, drawMonth, drawWeek } from "@/lib/story";
import { useMonthPhotos, useRecap } from "@/lib/swr";
import { monthName, timeWords, weekDays } from "@/lib/time-words";

/** The name of what is shown, between an arrow back in time and one forward. */
function Steps({ title, onBack, onNext }: { title: string; onBack?: () => void; onNext?: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <button onClick={onBack} disabled={!onBack} aria-label="Өмнөх" className="press flex h-12 w-12 items-center justify-center rounded-2xl disabled:opacity-25">
        <ChevronLeft size={26} aria-hidden="true" />
      </button>
      <h2 className="font-display text-xl font-extrabold tnum" aria-live="polite">{title}</h2>
      <button onClick={onNext} disabled={!onNext} aria-label="Дараагийн" className="press flex h-12 w-12 items-center justify-center rounded-2xl disabled:opacity-25">
        <ChevronRight size={26} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Before the first quest: what a card looks like. Its own title says that it is an example, and nobody can send it. */
function ExampleCard() {
  const week = mongoliaWeekKey();
  const { id, name, taunts } = bossOfWeek(week);
  return (
    <StoryCard
      id="example"
      draw={(art, look) => drawWeek(art, look, "Жишээ карт", { week, quests: 5, minutes: 150, people: 1, pillars: { MOVE: 2, CREATE: 1, KIND: 1, EXPLORE: 1 }, boss: { id, name, beaten: false, says: taunts[1] } }, true)}
      label="Жишээ карт: 2.5 цаг утасгүй, 5 quest"
      fileName="sidequest"
      boss={{ id, beaten: false }}
      words={
        <div className="mx-auto mt-5 max-w-sm text-center @xl:mb-4 @xl:mt-0 @xl:text-left">
          <h2 className="font-display text-xl font-extrabold leading-tight [text-wrap:balance] @xl:text-2xl">Чиний карт ийм болно</h2>
          <p className="mt-2 text-[15px] leading-snug text-muted-foreground">Нэг quest батлагдахад долоо хоногийн чинь карт өөрөө зурагдана. Дүрсийг нь өөрөө сонгоод story-доо тавина.</p>
        </div>
      }
      action={<Link href="/quests" className="btn-game flex-1 text-center !py-4 text-base">Quest сонгох</Link>}
    />
  );
}

const Failed = ({ retry }: { retry: () => void }) => (
  <div className="py-16 text-center">
    <p className="text-muted-foreground">Уншиж чадсангүй.</p>
    <button onClick={retry} className="btn-game-outline mt-5">Дахин оролдох</button>
  </div>
);

function Weeks({ team }: { team: string | null }) {
  const { recap, isError, mutate } = useRecap();
  const [back, setBack] = useState(0);
  if (isError) return <Failed retry={() => mutate()} />;
  if (!recap) return <div className="skeleton-shimmer mx-auto aspect-[9/16] h-[min(32rem,53dvh)] rounded-[1.5rem] lg:h-[min(38rem,calc(100dvh-14rem))]" />;

  const group = recap.teams.find((t) => t.id === team);
  const weeks = group?.weeks ?? recap.me;
  const week = weeks[Math.min(back, weeks.length - 1)];
  if (!week) return <ExampleCard />;

  const title = group?.name ?? "Миний долоо хоног";
  const time = timeWords(week.minutes);
  return (
    <StoryCard
      id={`${group?.id ?? "me"} ${week.week} ${week.quests} ${week.minutes}`}
      draw={(art, look) => drawWeek(art, look, title, week, !group)}
      label={`${title}, ${weekDays(week.week)}: ${time.value} ${time.unit} утасгүй, ${week.quests} quest`}
      fileName={`sidequest-${week.week}`}
      boss={week.boss}
      turn={{ back: back < weeks.length - 1 ? () => setBack(back + 1) : undefined, next: back > 0 ? () => setBack(back - 1) : undefined }}
      words={
        // On a phone the card itself says it
        <div className="hidden @xl:mb-4 @xl:block">
          <h2 className="font-display text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{title}</h2>
          <p className="mt-1 text-muted-foreground tnum">{weekDays(week.week)}</p>
          <p className="mt-3 font-semibold leading-snug">{time.value} {time.unit} утасгүй, {week.quests} quest{week.people > 1 && `, ${week.people} хүн`}</p>
        </div>
      }
    >
      <p className="mt-5 text-center text-[13px] leading-snug text-muted-foreground @xl:text-left">Карт дээр хүний нэр, зураг, багийн код байхгүй. Цаг нь quest бүрийн төлөвлөсөн минутын нийлбэр.</p>
    </StoryCard>
  );
}

/** The owner's photos become one picture. They choose which ones strangers may see. */
function MonthStory({ month, photos }: { month: string; photos: WallPhoto[] }) {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState<string[]>(() => photos.slice(MAX_PHOTOS).map((p) => p.id));
  const chosen = photos.filter((p) => !left.includes(p.id));

  const flip = (id: string) =>
    setLeft((l) => (l.includes(id) ? (chosen.length < MAX_PHOTOS ? l.filter((x) => x !== id) : l) : chosen.length > 1 ? [...l, id] : l));

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-game w-full !py-4 text-base">Өөрийн зургаар story хийх</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`${monthName(month)} story-д`}>
        {open && (
          <>
            <p className="mb-3 text-[14px] leading-snug text-muted-foreground">Харуулахгүй зургаа дар. Найзынхаа царайтай зургийг тавихаасаа өмнө өөрөөс нь асуугаарай.</p>
            <ul className="mb-5 flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
              {photos.map((p) => {
                const on = !left.includes(p.id);
                return (
                  <li key={p.id} className="flex-shrink-0">
                    <button onClick={() => flip(p.id)} role="checkbox" aria-checked={on} aria-label={photoTitle(p)} className="press relative block h-16 w-16 overflow-hidden rounded-xl">
                      <span className={`block h-full w-full ${on ? "" : "opacity-35 grayscale"}`}><MediaThumb url={p.mediaUrl} type={p.mediaType} px={160} /></span>
                      {on && <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-volt text-ink"><Check size={14} strokeWidth={3.5} aria-hidden="true" /></span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <StoryCard
              id={`${month} ${chosen.map((p) => p.id).join()}`}
              draw={(art, look) => drawMonth(art, look, month, chosen.map((p) => ({ url: thumb(p.mediaUrl, 640), title: photoTitle(p) })), photos.length, photos.reduce((sum, p) => sum + p.minutes, 0))}
              label={`${monthName(month)}: ${chosen.length} зураг`}
              fileName={`sidequest-${month}`}
            />
          </>
        )}
      </Sheet>
    </>
  );
}

function Months({ team }: { team: string | null }) {
  const now = mongoliaMonthKey();
  const [month, setMonth] = useState(now);
  const { wall, isError, mutate } = useMonthPhotos(team, month);
  const mine = wall?.photos.filter((p) => p.mine) ?? [];
  return (
    <>
      <Steps
        title={month.slice(0, 4) === now.slice(0, 4) ? monthName(month) : `${month.slice(0, 4)} ${monthName(month)}`}
        onBack={wall?.from && month > wall.from ? () => setMonth(shiftMonth(month, -1)) : undefined}
        onNext={month < now ? () => setMonth(shiftMonth(month, 1)) : undefined}
      />
      {isError ? (
        <Failed retry={() => mutate()} />
      ) : !wall ? (
        <div className="skeleton-shimmer mt-4 h-80 rounded-[1.75rem]" />
      ) : wall.photos.length === 0 ? (
        <div className="lg:mt-3">
          <EmptyState title="Энэ сарын хана хоосон" text="Батлагдсан quest бүрийн зураг энд өлгөгдөнө. Сарын эцэст нэг зураг болгоод story-доо тавьж болно.">
            <Link href="/quests" className="btn-game">Quest сонгох</Link>
          </EmptyState>
          <QuestsNext title="Эхний зураг эндээс гарна" className="mt-6 lg:mt-9" />
        </div>
      ) : (
        <>
          <PhotoWall photos={wall.photos} names={!!team} />
          <div className="mx-auto mt-6 max-w-xl">
            {mine.length > 0 && <MonthStory key={`${team} ${month}`} month={month} photos={mine} />}
            {team && <p className="mt-4 text-center text-[13px] leading-snug text-muted-foreground">Энэ ханыг зөвхөн багийнхан чинь харна. Гадагш зөвхөн өөрийн зургаа гаргаж чадна.</p>}
          </div>
        </>
      )}
    </>
  );
}

function Recap() {
  const params = useSearchParams();
  const { recap } = useRecap();
  const [tab, setTab] = useState<"week" | "month">(params.get("tab") === "month" ? "month" : "week");
  // The team of the link, then the first team that has done something, then the person
  const [picked, setPicked] = useState<string | null>(params.get("team"));
  const busiest = recap?.teams.filter((t) => t.weeks.length > 0).sort((a, b) => (a.weeks[0].week < b.weeks[0].week ? 1 : -1))[0]?.id;
  const team = picked === "me" ? null : (recap?.teams.find((t) => t.id === picked)?.id ?? busiest ?? null);

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-4 lg:max-w-none lg:px-8">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1 lg:max-w-sm">
        {([["week", "Долоо хоног"], ["month", "Сар"]] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`relative isolate min-h-11 rounded-xl text-sm font-bold ${tab === key ? "text-ink" : "text-muted-foreground"}`}>
            {tab === key && <motion.span layoutId="recap-tab" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {label}
          </button>
        ))}
      </div>

      {recap && recap.teams.length > 0 && (
        <div role="radiogroup" aria-label="Хэнийх" className="hide-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
          {[...recap.teams.map((t) => ({ id: t.id, name: t.name })), { id: "me", name: "Би" }].map((g) => {
            const on = (team ?? "me") === g.id;
            return (
              <button key={g.id} role="radio" aria-checked={on} onClick={() => setPicked(g.id)} className={`press min-h-11 max-w-[14rem] flex-shrink-0 truncate rounded-full px-4 text-sm font-semibold ${on ? "bg-foreground text-background" : "bg-secondary"}`}>
                {g.name}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 lg:mt-6">{tab === "week" ? <Weeks key={team} team={team} /> : <Months key={team} team={team} />}</div>
    </div>
  );
}

/** What was done, as something to look at and to show: a card for every week and a wall of photos for every month. */
export default function RecapPage() {
  return (
    <>
      <TopBar showBack title="Story карт" />
      <Suspense>
        <Recap />
      </Suspense>
    </>
  );
}
