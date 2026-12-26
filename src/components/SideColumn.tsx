"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Crown, Search, Timer } from "lucide-react";
import Boss from "@/components/boss/Boss";
import HpBar from "@/components/boss/HpBar";
import CityCard from "@/components/city/CityCard";
import EventCard from "@/components/event/EventCard";
import PillarIcon from "@/components/PillarIcon";
import QrCode from "@/components/QrCode";
import { questRank, splitLeadingEmoji } from "@/components/QuestCard";
import UserAvatar from "@/components/UserAvatar";
import { bossOfWeek } from "@/lib/bosses";
import { mongoliaWeekKey } from "@/lib/mongolia-time";
import { pillarOf } from "@/lib/pillars";
import { useBoss, useLeaderboard, useQuests, useUser } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";

const CARD = "rounded-3xl border border-border bg-card";

function Head({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-4 pb-1 pt-4">
      <h2 className="font-display text-[17px] font-bold leading-tight">{title}</h2>
      <Link href={href} className="text-sm font-semibold text-volt underline-offset-4 hover:underline">Бүгд</Link>
    </div>
  );
}

function FindPeople() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/users?q=${encodeURIComponent(q.trim())}` : "/users");
        setQ("");
      }}
      className="relative"
    >
      <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Хүн хайх"
        placeholder="Найзаа нэрээр нь хай"
        className="h-11 w-full rounded-2xl border border-border bg-secondary pl-11 pr-4 text-[15px] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </form>
  );
}

/** The fight of the week, or the way to a team that could fight */
function BossNow() {
  const { battle, isLoading } = useBoss();
  if (isLoading) return <div className="skeleton-shimmer h-36 rounded-3xl" />;
  const boss = battle?.boss ?? bossOfWeek(mongoliaWeekKey());
  return (
    <Link href={battle ? `/lobbies/${battle.lobby.id}` : "/lobbies"} className={`${CARD} group flex items-center gap-2 overflow-hidden py-3 pl-2 pr-4`}>
      <Boss
        id={boss.id}
        mood={battle?.defeated ? "defeated" : "idle"}
        health={battle ? battle.hp / battle.maxHp : 1}
        className="h-32 w-auto flex-shrink-0 transition-transform duration-300 ease-out group-hover:-rotate-3 group-hover:scale-105"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-xl font-black leading-tight">{boss.name}</span>
        {battle ? (
          <>
            <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{battle.defeated ? "Баг чинь ялсан" : battle.lobby.name}</span>
            <HpBar hp={battle.hp} max={battle.maxHp} className="mt-2.5 block !h-4" />
            <span className="mt-2 block text-[13px] font-semibold tnum">Чиний цохилт: {battle.myDamage}</span>
          </>
        ) : (
          <>
            <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">Ганцаараа ялахгүй. Багаа цуглуул.</span>
            <span className="btn-game mt-3 !px-4 !py-2 !text-[13px]">Багтай болох</span>
          </>
        )}
      </span>
    </Link>
  );
}

function QuestsNow() {
  const { quests } = useQuests();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const open = (quests as any[]).filter((q) => questRank(q) === 0).slice(0, 3);
  if (open.length === 0) return null;
  return (
    <section className={`${CARD} group-has-[[data-quests-here]]/frame:hidden`}>
      <Head title="Өнөөдөр хийх" href="/quests" />
      <ul className="px-2 pb-2">
        {open.map((q) => {
          const pillar = pillarOf(q);
          return (
            <li key={q.id} data-pillar={pillar}>
              <Link href={`/quests/${q.id}`} className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-secondary">
                <span className="pillar-solid flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-xl">
                  {splitLeadingEmoji(q.title).emoji ?? <PillarIcon pillar={pillar} size={20} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold leading-tight">{splitLeadingEmoji(q.title).rest || q.title}</span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-muted-foreground tnum"><Timer size={13} aria-hidden="true" /> {q.minutes ?? 20} мин</span>
                </span>
                {!q.forUserId && <span className="pillar-text flex-shrink-0 font-display text-sm font-bold tnum">+{q.xpReward}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TopFive() {
  const { user } = useUser();
  const { leaderboard, isLoading } = useLeaderboard();
  if (isLoading) return <div className="skeleton-shimmer h-64 rounded-3xl" />;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const top = (leaderboard as any[]).slice(0, 5).filter((e) => e.xp > 0);
  return (
    <section className={CARD}>
      <Head title="Чансаа" href="/leaderboard" />
      {top.length === 0 ? (
        <p className="flex items-center gap-3 px-4 pb-4 pt-1 text-[13px] leading-snug text-muted-foreground">
          <Crown size={26} className="flex-shrink-0 text-neon-gold" fill="currentColor" aria-hidden="true" /> Титэм эзэнгүй байна. Эхний quest-ийг хийсэн хүн тэргүүлнэ.
        </p>
      ) : (
        <ol className="px-2 pb-2">
          {top.map((e) => (
            <li key={e.id}>
              <Link href={`/users/${e.username}`} className={`flex items-center gap-3 rounded-2xl px-2 py-1.5 transition-colors hover:bg-secondary ${e.id === user?.id ? "bg-secondary" : ""}`}>
                <span className={`w-5 flex-shrink-0 text-center font-display text-[15px] font-bold tnum ${e.rank === 1 ? "text-neon-gold" : "text-muted-foreground"}`}>{e.rank}</span>
                <UserAvatar user={e} size={34} linkToProfile={false} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{e.id === user?.id ? "Чи" : e.displayName}</span>
                <span className="font-display text-sm font-bold tnum">{e.xp.toLocaleString("en-US")}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Quests happen outside, so the way to the phone is always here */
const OnThePhone = () => (
  <section className={`${CARD} flex items-center gap-4 p-3.5`}>
    <QrCode text={window.location.origin} label="SideQuest-ийг утсан дээр нээх QR код" className="h-24 w-24 flex-shrink-0 rounded-xl" />
    <div>
      <h2 className="font-display text-[17px] font-bold leading-tight">Утсан дээрээ нээ</h2>
      <p className="mt-1 text-[13px] leading-snug text-muted-foreground">Quest-ийн зургаа гадаанаас шууд илгээнэ. Камераараа уншуул.</p>
    </div>
  </section>
);

const LINKS = [
  { href: "/help", label: "Тусламж" },
  { href: "/class", label: "Багш нарт" },
  { href: "/impact", label: "Юу өөрчилсөн бэ" },
  { href: "/privacy", label: "Нууцлал" },
  { href: "/terms", label: "Нөхцөл" },
];

/** The right column of a computer screen: what goes on today, beside every page that shows only one thing. */
export default function SideColumn() {
  const wide = useWide("xl");
  const pathname = usePathname();
  const on = (path: string) => pathname.startsWith(path);
  return (
    <aside aria-label="Өнөөдөр" className="hidden w-[21.5rem] flex-shrink-0 xl:block print:hidden">
      <div className="hide-scrollbar sticky top-0 max-h-dvh space-y-4 overflow-y-auto pb-8 pr-8 pt-3.5">
        {wide && (
          <>
            {!on("/users") && <FindPeople />}
            {!on("/lobbies") && !on("/contest") && !on("/event") && <BossNow />}
            {!on("/quests") && <QuestsNow />}
            {!on("/event") && <EventCard />}
            {!on("/leaderboard") && <TopFive />}
            {!on("/city") && <CityCard />}
            <OnThePhone />
            <nav aria-label="Нэмэлт холбоос">
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-[13px] text-muted-foreground">
                {LINKS.map((l) => (
                  <li key={l.href}><Link href={l.href} className="underline-offset-4 hover:text-foreground hover:underline">{l.label}</Link></li>
                ))}
              </ul>
            </nav>
          </>
        )}
      </div>
    </aside>
  );
}
