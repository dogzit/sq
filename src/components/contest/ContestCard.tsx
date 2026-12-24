"use client";

import Link from "next/link";
import { ChevronRight, Clock, Crown } from "lucide-react";
import HpBar from "@/components/boss/HpBar";
import FourBosses from "@/components/contest/FourBosses";
import { contestDays } from "@/lib/contest-rules";
import { eventWhen } from "@/lib/events";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { useContest } from "@/lib/swr";
import type { ContestView } from "@/lib/contest";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A contest that is weeks away, or a result that everybody has seen, makes way for the quests of today */
const isNews = ({ phase, first, last }: ContestView) =>
  (phase !== "soon" || Date.parse(`${first}T00:00:00+08:00`) - Date.now() < 7 * DAY_MS) && (phase !== "done" || Date.now() - Date.parse(`${last}T00:00:00+08:00`) < 5 * DAY_MS);

function news({ phase, me, sides, first, last }: ContestView): string {
  if (phase === "soon") return "Дөрвөн босс нийлээд ирж байна";
  if (phase === "counting") return "Сүүлийн санал хаагдаж байна. Дүн өглөө гарна";
  if (phase === "done") {
    const winners = sides.filter((s) => s.winner);
    return winners.length > 0 ? `${winners.map((s) => s.name).join(", ")} түрүүллээ` : "Дүнгээ хараарай";
  }
  if (!me.student) return `Өнөөдөр ${me.className}: ${me.hitToday} сурагч цохисон`;
  if (me.late) return "Ангийнхантайгаа хамт quest хий";
  const today = contestDays({ first, last }).indexOf(mongoliaDateKey());
  return me.days.includes(today) ? "Өнөөдрийн цохилт чинь орсон" : "Өнөөдөр хараахан цохиогүй байна";
}

/** The way from the first page to the contest: only for people whose class is in one. */
export default function ContestCard() {
  const { contest } = useContest();
  if (!contest || !isNews(contest)) return null;
  const over = contest.phase === "done";

  return (
    <Link href="/contest" className="press flex items-center gap-3 overflow-hidden rounded-[1.5rem] bg-[#3B1A94] py-3.5 pl-1.5 pr-4 text-white">
      <FourBosses hp={contest.hp} maxHp={contest.maxHp} still className="w-[9.5rem] flex-shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="font-display text-xl font-black leading-tight [overflow-wrap:anywhere]">{contest.title}</span>
          <ChevronRight size={20} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
        </span>
        <span className="mt-0.5 block text-[13px] font-medium leading-snug">{news(contest)}</span>
        {contest.phase === "live" && <HpBar hp={contest.hp} max={contest.maxHp} className="mt-2.5 block !h-4" />}
        <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-[#FFD564]">
          {over ? <Crown size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />} {over ? "Дүн" : eventWhen(contest)}
        </span>
      </span>
    </Link>
  );
}
