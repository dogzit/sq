"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Camera, Coins, Flame } from "lucide-react";
import ProveList from "@/components/ProveList";
import Sheet from "@/components/Sheet";
import ThemeToggle from "@/components/ThemeToggle";
import UserAvatar from "@/components/UserAvatar";
import { everyMinute } from "@/lib/clock";
import { shownEvent } from "@/lib/events";
import { ADMIN, EVENT, SIDE_GROUPS, SIDE_MAIN, type Place } from "@/lib/places";
import { useNotifications, useQuests, useUser } from "@/lib/swr";
import { calculateLevel, levelProgress, xpToNextLevel } from "@/lib/utils";

/** A laptop of a school is only 768 high, and the browser takes a part of that: there the rows are lower. */
const ROW = "h-10 [@media(max-height:50rem)]:h-9 [@media(max-height:43rem)]:h-8";

function Row({ place: { href, label, icon: Icon }, active, badge = 0 }: { place: Place; active: boolean; badge?: number }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`relative isolate flex scroll-my-6 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors ${ROW} ${active ? "text-volt" : "hover:bg-sidebar-accent/70"}`}
      >
        {active && <motion.span layoutId="side-pill" className="absolute inset-0 -z-10 rounded-xl bg-sidebar-accent" transition={{ type: "spring", stiffness: 480, damping: 38 }} />}
        <Icon size={20} strokeWidth={active ? 2.5 : 2} className={active ? "" : "text-muted-foreground"} aria-hidden="true" />
        <span className="flex-1 truncate">{label}</span>
        {badge > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-neon-pink px-1.5 text-[11px] font-bold leading-none text-[#22000E] tnum">{badge > 9 ? "9+" : badge}</span>
        )}
      </Link>
    </li>
  );
}

/** The menu of a computer screen. A phone has the bar at the bottom instead. */
export default function SideNav() {
  const pathname = usePathname();
  const { user } = useUser();
  const { quests } = useQuests();
  const { unreadCount } = useNotifications();
  const event = useSyncExternalStore(everyMinute, () => !!shownEvent(), () => false);
  const [proving, setProving] = useState(false);
  const menu = useRef<HTMLElement>(null);

  // On a low screen the menu scrolls, so bring the place of this page into sight
  useEffect(() => {
    menu.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [pathname, event]);

  const badges: Record<string, number> = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "/quests": quests.reduce((n: number, q: any) => n + (q._count?.submissions ?? 0), 0),
    "/notifications": unreadCount,
    "/achievements": user?.unclaimedAchievements ?? 0,
  };
  const row = (place: Place) => <Row key={place.href} place={place} active={pathname.startsWith(place.href)} badge={badges[place.href]} />;

  return (
    <div data-floor className="fixed inset-y-0 left-0 z-50 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex xl:w-64 print:hidden">
      <div className="flex h-[4.5rem] flex-shrink-0 items-center justify-between pl-5 pr-3 [@media(max-height:43rem)]:h-14">
        <Link href="/dashboard" className="press flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-96.png" alt="" width={34} height={34} loading="lazy" className="rounded-[0.65rem]" />
          <span className="font-display text-xl font-black">SideQuest</span>
        </Link>
        <ThemeToggle />
      </div>

      <nav ref={menu} aria-label="Үндсэн цэс" className="hide-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-1">
        <ul className="space-y-0.5">
          {SIDE_MAIN.map(row)}
          {event && row(EVENT)}
        </ul>
        {SIDE_GROUPS.map(({ title, places }, i) => (
          <section key={title}>
            <h2 className="px-3 pb-1 pt-4 text-[13px] font-medium text-muted-foreground [@media(max-height:43rem)]:pt-2">{title}</h2>
            <ul className="space-y-0.5">
              {places.map(row)}
              {i === SIDE_GROUPS.length - 1 && user?.isAdmin && row(ADMIN)}
            </ul>
          </section>
        ))}
      </nav>

      <div className="flex-shrink-0 space-y-2 border-t border-sidebar-border p-3">
        <button onClick={() => setProving(true)} className="btn-game flex w-full items-center justify-center gap-2">
          <Camera size={19} aria-hidden="true" /> Quest батлах
        </button>
        {user ? (
          <Link href="/profile" aria-current={pathname === "/profile" ? "page" : undefined} className={`flex items-center gap-3 rounded-2xl p-2 transition-colors ${pathname === "/profile" ? "bg-sidebar-accent" : "hover:bg-sidebar-accent/70"}`}>
            <UserAvatar user={user} size={38} linkToProfile={false} ring />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold leading-tight">{user.displayName}</span>
              <span className="mt-1 flex items-center gap-1.5" title={`Дараагийн түвшин хүртэл ${xpToNextLevel(user.xp)} XP`}>
                <span className="flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-md bg-volt px-1 font-display text-[11px] font-extrabold leading-none text-ink tnum">{calculateLevel(user.xp)}<span className="sr-only">-р түвшин</span></span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sidebar-border"><span className="block h-full rounded-full bg-volt" style={{ width: `${levelProgress(user.xp) * 100}%` }} /></span>
              </span>
            </span>
            <span className="flex flex-col items-end gap-0.5 font-display text-[13px] font-bold leading-none tnum">
              <span className="inline-flex items-center gap-1 text-neon-gold"><Coins size={14} aria-hidden="true" /> {(user.coins ?? 0).toLocaleString("en-US")}<span className="sr-only"> coin</span></span>
              <span className={`inline-flex items-center gap-1 ${user.streak > 0 ? "text-neon-orange" : "text-muted-foreground"}`}><Flame size={14} fill={user.streak > 0 ? "currentColor" : "none"} aria-hidden="true" /> {user.streak}<span className="sr-only"> хоног дараалсан</span></span>
            </span>
          </Link>
        ) : (
          <div className="skeleton-shimmer h-[3.4rem] rounded-2xl" />
        )}
      </div>

      <Sheet open={proving} onClose={() => setProving(false)} title="Юу хийсэн бэ?">
        <ProveList onPick={() => setProving(false)} limit={8} />
      </Sheet>
    </div>
  );
}
