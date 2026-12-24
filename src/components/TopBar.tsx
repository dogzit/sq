"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bell } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { useNotifications } from "@/lib/swr";

interface TopBarProps {
  title: string;
  showBack?: boolean;
  rightAction?: React.ReactNode;
  /** Lies over the page's own scene instead of above it. */
  overlay?: boolean;
}

export default function TopBar({ title, showBack, rightAction, overlay }: TopBarProps) {
  const router = useRouter();
  const { unreadCount } = useNotifications();

  return (
    <header
      className={
        overlay
          ? "absolute inset-x-0 top-[env(safe-area-inset-top)] z-40 flex h-[3.75rem] items-center justify-between px-4 text-white"
          : "sticky top-0 z-40 flex h-[3.75rem] items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-xl"
      }
    >
      <div className="flex min-w-0 items-center gap-1">
        {showBack && (
          <button
            onClick={() => router.back()}
            aria-label="Буцах"
            className={`press -ml-3 flex h-11 w-11 flex-shrink-0 items-center justify-center ${overlay ? "" : "text-muted-foreground hover:text-foreground"}`}
          >
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
        )}
        <h1 className="truncate font-display text-[1.05rem] font-bold">{title}</h1>
      </div>
      <div className="flex flex-shrink-0 items-center gap-1">
        {rightAction}
        <Link
          href="/notifications"
          aria-label={unreadCount > 0 ? `Мэдэгдэл, ${unreadCount} уншаагүй` : "Мэдэгдэл"}
          className={`press relative flex h-11 w-11 items-center justify-center rounded-xl ${overlay ? "" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Bell size={21} aria-hidden="true" className={unreadCount > 0 ? "animate-wiggle" : ""} />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-neon-pink px-1 text-[10px] font-bold leading-none text-[#22000E]">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Link>
        {!overlay && <ThemeToggle />}
      </div>
    </header>
  );
}
