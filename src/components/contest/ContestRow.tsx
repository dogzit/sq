"use client";

import Link from "next/link";
import { ChevronRight, Swords } from "lucide-react";
import { eventWhen } from "@/lib/events";
import { useContest } from "@/lib/swr";

/** One line that leads to the contest of this person's class, if there is one. */
export default function ContestRow({ className = "" }: { className?: string }) {
  const { contest } = useContest();
  if (!contest) return null;
  return (
    <Link href="/contest" className={`press flex min-h-[3.25rem] items-center gap-3 rounded-2xl bg-secondary px-4 py-2 text-[15px] font-semibold leading-snug ${className}`}>
      <Swords size={21} className="flex-shrink-0 text-neon-pink" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {contest.title} <span className="font-normal text-muted-foreground">{contest.phase === "done" ? "Дүн гарсан" : contest.phase === "counting" ? "Дүн гарч байна" : eventWhen(contest)}</span>
      </span>
      <ChevronRight size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
