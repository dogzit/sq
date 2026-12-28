"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Activity, ChevronRight, Crown, Flame, Lock, Moon, Sprout, UserRound, type LucideIcon } from "lucide-react";
import { HEALTHS, HEALTH_WORDS, type Health } from "@/lib/team-health";
import type { TeamLine, TeamReport } from "@/lib/team-stats";
import { formatTimeAgo } from "@/lib/utils";

/** The fills were checked for colour blindness in this order, in both themes. The words never wear them: an icon and a name stand next to every colour. */
const LOOK: Record<Health, { icon: LucideIcon; ink: string; fill: string }> = {
  GOOD: { icon: Flame, ink: "text-volt", fill: "bg-[#5C8500] dark:bg-[#86AE12]" },
  SOME: { icon: Activity, ink: "text-neon-blue", fill: "bg-[#0A7FA3] dark:bg-[#1E9BC2]" },
  NEW: { icon: Sprout, ink: "text-neon-gold", fill: "bg-[#B37400] dark:bg-[#C98A0E]" },
  ALONE: { icon: UserRound, ink: "text-neon-violet", fill: "bg-[#6D4BE0] dark:bg-[#8B6CF5]" },
  QUIET: { icon: Moon, ink: "text-neon-pink", fill: "bg-[#D92670] dark:bg-[#EE3A82]" },
  CLOSED: { icon: Lock, ink: "text-muted-foreground", fill: "bg-secondary" },
};

export const KIND_WORDS = { TEAM: "Найзуудын баг", FAMILY: "Гэр бүл", CLASSROOM: "Анги" };

export function HealthTag({ health }: { health: Health }) {
  const { icon: Icon, ink } = LOOK[health];
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
      <Icon size={16} strokeWidth={2.4} className={ink} aria-hidden="true" /> {HEALTH_WORDS[health].name}
    </span>
  );
}

/** How many teams are doing well and how many are not. With `onPick` a press on a word shows those teams only, and a second press all of them again. */
export function HealthBar({ teams, picked = null, onPick }: { teams: TeamLine[]; picked?: Health | null; onPick?: (health: Health | null) => void }) {
  const parts = HEALTHS.map((health) => ({ health, count: teams.filter((t) => t.health === health).length })).filter((p) => p.count > 0);
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {parts.filter((p) => p.health !== "CLOSED").map(({ health, count }) => (
          <motion.span
            key={health}
            className={`${LOOK[health].fill} transition-opacity ${picked && picked !== health ? "opacity-30" : ""}`}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: count }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
      </div>
      <ul className={`flex flex-wrap ${onPick ? "mt-3 gap-2" : "mt-2 gap-x-4 gap-y-1"}`}>
        {parts.map(({ health, count }) => {
          const text = <><HealthTag health={health} /> <span className="font-bold tnum">{count}</span></>;
          return (
            <li key={health}>
              {onPick ? (
                <button onClick={() => onPick(picked === health ? null : health)} aria-pressed={picked === health} className={`press inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 ${picked === health ? "border-foreground bg-secondary" : "border-border hover:bg-secondary"}`}>{text}</button>
              ) : (
                <span className="inline-flex items-center gap-1.5">{text}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Quests of the last weeks as small columns, the newest at the right. An empty week keeps a low mark, so a gap is seen as one. */
function WeekMarks({ quests }: { quests: number[] }) {
  const max = Math.max(4, ...quests);
  return (
    <span className="flex h-8 items-end gap-0.5" role="img" aria-label={`Долоо хоног бүрийн quest: ${quests.join(", ")}`}>
      {quests.map((n, i) => (
        <span key={i} className={`w-1.5 ${n ? "rounded-t-[3px] bg-[var(--volt-ink)]" : "bg-border"}`} style={{ height: n ? `${Math.max(12, (n / max) * 100)}%` : 2 }} />
      ))}
    </span>
  );
}

/** The weeks of one team. Every column says its number, so it needs no axis, and a crown stands over a week whose boss fell. */
export function WeekColumns({ weeks }: { weeks: TeamReport["weeks"] }) {
  const max = Math.max(4, ...weeks.map((w) => w.quests));
  return (
    <ol className="flex">
      {weeks.map(({ week, quests, boss }, i) => (
        <li key={week} className="min-w-0 flex-1 text-center">
          <span className="flex h-40 flex-col items-center justify-end">
            {boss.hp === 0 && <Crown size={17} strokeWidth={2.4} className="mb-0.5 text-neon-gold" role="img" aria-label="Боссоо ялсан" />}
            <span className="font-display text-[15px] font-bold tnum">{quests}</span>
            <motion.span
              className="mt-1 w-6 max-w-[70%] rounded-t-[4px] bg-[var(--volt-ink)]"
              initial={{ height: 0 }}
              animate={{ height: `${(quests / max) * 68}%` }}
              transition={{ duration: 0.5, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
            />
          </span>
          <span className="block border-t border-border pt-1.5 text-xs text-muted-foreground tnum">{week.slice(5).replace("-", ".")}</span>
        </li>
      ))}
    </ol>
  );
}

const LINE = "lg:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_6.5rem_6rem_7.5rem_1.125rem] lg:gap-x-5";

/** One team on one line of a wide screen, or in a small block on a phone. It leads to the page of the team. */
function TeamRow({ team }: { team: TeamLine }) {
  const { boss, health } = team;
  const facts = [
    { at: "lg:col-start-2", main: `${team.members}/${team.maxMembers} хүн`, join: ", ", sub: `${team.doers} идэвхтэй` },
    { at: "lg:col-start-3", main: `${team.done} quest`, join: ", ", sub: `өмнө нь ${team.before}` },
    { at: "lg:col-start-5", main: boss.hp ? `Босс ${Math.ceil((boss.hp / boss.max) * 100)}%` : "Босс унасан", join: " ", sub: boss.hp ? "амь үлдсэн" : "" },
    { at: "lg:col-start-6", main: team.seenAt ? formatTimeAgo(new Date(team.seenAt)) : "", join: " ", sub: "орсон" },
  ];
  return (
    <li className="border-b border-border last:border-0">
      <Link href={`/admin/lobbies/${team.id}`} className={`press grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1.5 py-3.5 ${LINE}`}>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{team.name}</span>
          <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <HealthTag health={health} />
            {team.kind !== "TEAM" && <span>{team.kind === "CLASSROOM" ? team.school : KIND_WORDS.FAMILY}</span>}
            {!team.checked && <span className="text-neon-gold">батлаагүй</span>}
          </span>
        </span>
        <span className="lg:col-start-4 lg:row-start-1"><WeekMarks quests={team.weeks} /></span>
        <ChevronRight size={18} className="text-muted-foreground lg:col-start-7 lg:row-start-1" aria-hidden="true" />
        {health !== "CLOSED" && (
          <span className="col-span-3 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground tnum lg:contents">
            {facts.map(({ at, main, join, sub }) => (
              <span key={at} className={`${at} lg:row-start-1`}>
                <span className="font-semibold text-foreground lg:block">{main}</span>
                {sub && <><span className="lg:hidden">{join}</span><span className="lg:block">{sub}</span></>}
              </span>
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}

export function TeamRows({ teams }: { teams: TeamLine[] }) {
  return (
    <>
      <div className={`mt-5 hidden text-sm text-muted-foreground lg:grid ${LINE}`} aria-hidden="true">
        {["Баг", "Хүн", "7 хоногт", "8 долоо хоног", "Босс", "Сүүлд"].map((name) => <span key={name} className="whitespace-nowrap">{name}</span>)}
      </div>
      <ul className="mt-2 lg:mt-0">{teams.map((team) => <TeamRow key={team.id} team={team} />)}</ul>
    </>
  );
}
