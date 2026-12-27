"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Bell } from "lucide-react";
import BackButton from "@/components/BackButton";
import HolidayString from "@/components/holiday/HolidayString";
import { StateTag } from "@/components/Soon";
import ThemeToggle from "@/components/ThemeToggle";
import type { Feature } from "@/lib/features";
import { inSideMenu } from "@/lib/places";
import { useNotifications } from "@/lib/swr";

interface TopBarProps {
  title: string;
  /** A computer has the name of the app in its side menu, so the page may say something else there */
  wideTitle?: string;
  showBack?: boolean;
  rightAction?: React.ReactNode;
  /** Lies over the page's own scene instead of above it. */
  overlay?: boolean;
  /** A page that is not finished says so beside its name */
  feature?: Feature;
}

/** The name of the page. On a computer the bell and the theme live in the side menu, and no page lies under the bar. */
export default function TopBar({ title, wideTitle, showBack, rightAction, overlay, feature }: TopBarProps) {
  const pathname = usePathname();
  const inMenu = inSideMenu(pathname);
  const { unreadCount } = useNotifications();

  return (
    <>
    {/* The tab of the browser. React puts it into the head of the page. */}
    <title>{!title || title === "SideQuest" ? "SIDEQUEST" : `${title} | SIDEQUEST`}</title>
    <header
      data-floor
      className={`z-40 flex h-[3.75rem] items-center justify-between px-4 lg:sticky lg:top-[env(safe-area-inset-top)] lg:h-[4.5rem] lg:border-0 lg:bg-background/90 lg:px-8 lg:text-foreground lg:backdrop-blur-xl ${
        overlay ? "absolute inset-x-0 top-0 text-white" : "sticky top-[env(safe-area-inset-top)] border-b border-border bg-background/90 backdrop-blur-xl"
      }`}
    >
      <div className="flex min-w-0 items-center gap-1">
        {showBack && (
          <BackButton className={`lg:text-muted-foreground lg:hover:text-foreground ${inMenu ? "lg:hidden" : ""} ${overlay ? "" : "text-muted-foreground hover:text-foreground"}`} />
        )}
        <h1 className="truncate font-display text-[1.05rem] font-bold lg:text-2xl lg:font-extrabold">
          {wideTitle ? <><span className="lg:hidden">{title}</span><span className="hidden lg:inline">{wideTitle}</span></> : title}
        </h1>
        {/* Beside a button the name would have no room left on a phone, so such a page shows the tag below */}
        {feature && <StateTag feature={feature} className={`ml-1.5 ${rightAction ? "max-lg:hidden" : ""}`} />}
      </div>
      <div className="flex flex-shrink-0 items-center gap-1">
        {rightAction}
        <Link
          href="/notifications"
          aria-label={unreadCount > 0 ? `Мэдэгдэл, ${unreadCount} уншаагүй` : "Мэдэгдэл"}
          className={`press relative flex h-11 w-11 items-center justify-center rounded-xl lg:hidden ${overlay ? "" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Bell size={21} aria-hidden="true" className={unreadCount > 0 ? "animate-wiggle" : ""} />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-neon-pink px-1 text-[10px] font-bold leading-none text-[#22000E]">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Link>
        {!overlay && <span className="max-[22rem]:-ml-1 lg:hidden"><ThemeToggle /></span>}
      </div>
    </header>
    {/* A scene has a string of its own, and a map needs its upper edge */}
    {!overlay && pathname !== "/map" && <HolidayString />}
    </>
  );
}
