"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Crown, Flame, Lock, School, UserPlus } from "lucide-react";
import ClassRanking from "@/components/classroom/ClassRanking";
import Soon from "@/components/Soon";
import TitleTag from "@/components/TitleTag";
import TopBar from "@/components/TopBar";
import CountUp from "@/components/CountUp";
import EarnList, { teamWays, XP_WAYS } from "@/components/EarnList";
import { SkeletonList } from "@/components/Skeleton";
import UserAvatar from "@/components/UserAvatar";
import { isClosed } from "@/lib/features";
import { useLeaderboard, useLobbies, useUser } from "@/lib/swr";

type Entry = {
  id: string;
  rank: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  equippedFrameValue: string | null;
  xp: number;
  xpInLobby?: number;
  level: number;
  streak: number;
  equippedTitle?: string | null;
};

const xpOf = (e: Entry) => e.xpInLobby ?? e.xp;

const STEP: Record<number, { h: number; cls: string; delay: number }> = {
  1: { h: 148, cls: "bg-neon-gold text-[#241800]", delay: 0.32 },
  2: { h: 104, cls: "bg-neon-blue text-[#00202A]", delay: 0.16 },
  3: { h: 76, cls: "bg-neon-pink text-[#22000E]", delay: 0 },
};

function Podium({ top, meId }: { top: Entry[]; meId?: string }) {
  const order = [top[1], top[0], top[2]].filter(Boolean);
  return (
    <ol className="flex items-end justify-center gap-2 pt-8 lg:gap-3 lg:pt-4 lg:[--step:1.3]" aria-label="Эхний гурав">
      {order.map((e) => {
        const s = STEP[e.rank];
        return (
          <li key={e.id} className="w-[31%] max-w-[9rem] lg:max-w-[14rem]">
            <Link href={`/users/${e.username}`} className="press block text-center">
              <motion.div
                initial={{ opacity: 0, y: -26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 17, delay: s.delay + 0.22 }}
              >
                {e.rank === 1 && <Crown size={30} className="mx-auto mb-1 text-neon-gold" fill="currentColor" aria-hidden="true" />}
                <div className="flex justify-center">
                  <UserAvatar user={e} size={e.rank === 1 ? 76 : 60} linkToProfile={false} />
                </div>
                <div className="mt-2 truncate text-[15px] font-bold leading-tight">{e.id === meId ? "Чи" : e.displayName}</div>
                {e.equippedTitle && <TitleTag title={e.equippedTitle} className="mt-1" />}
              </motion.div>
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: "spring", stiffness: 210, damping: 20, delay: s.delay }}
                style={{ height: `calc(${s.h}px * var(--step, 1))`, originY: 1 }}
                className={`mt-2.5 flex flex-col items-center justify-start rounded-t-2xl pt-3 ${s.cls}`}
              >
                <span className="font-display text-4xl font-black leading-none">{e.rank}</span>
                <span className="mt-1.5 font-display text-[15px] font-bold tnum">
                  <CountUp value={xpOf(e)} />
                </span>
              </motion.div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

const CLASSES = "classes";
/** Under fewer rows than this there is room to say how to get up */
const SHORT = 10;

function Leaderboard() {
  const [lobbyId, setLobbyId] = useState(useSearchParams().get("of") === CLASSES ? CLASSES : "");
  const { user } = useUser();
  const { lobbies } = useLobbies();
  const { leaderboard, isLoading, isError } = useLeaderboard(lobbyId === CLASSES ? undefined : lobbyId || undefined);
  const list = leaderboard as Entry[];
  const noClasses = isClosed("classes", user);

  const mine = list.findIndex((e) => e.id === user?.id);
  // The nearest person with more XP than me
  const above = mine > 0 ? (list.slice(0, mine).reverse().find((e) => xpOf(e) > xpOf(list[mine])) ?? null) : null;
  const podium = list.slice(0, 3).filter((e) => xpOf(e) > 0);
  const own = (lobbies as { id: string; kind?: string }[]).find((l) => l.id === lobbyId);

  return (
    <div className="mx-auto max-w-xl px-4 py-4 lg:max-w-none lg:px-8">
      <div className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
        {[{ id: "", name: "Бүгд" }, ...lobbies, { id: CLASSES, name: "Ангиуд" }].map((l: { id: string; name: string }) => (
          <button
            key={l.id}
            onClick={() => setLobbyId(l.id)}
            aria-pressed={lobbyId === l.id}
            className={`press inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm font-semibold ${lobbyId === l.id ? "bg-volt text-ink" : "bg-secondary text-secondary-foreground"}`}
          >
            {l.id === CLASSES && (noClasses ? <Lock size={16} aria-hidden="true" /> : <School size={17} aria-hidden="true" />)} {l.name}
          </button>
        ))}
      </div>

      {lobbyId === CLASSES && noClasses ? (
        <Soon feature="classes" title="Ангиудын чансаа" text="Хамгийн олон хүн нь quest хийсэн анги тэргүүлнэ. Хөгжүүлж байна, анги нээгдэхэд энд гарна.">
          <Link href="/class" className="btn-game-outline">Ямар байх вэ?</Link>
        </Soon>
      ) : lobbyId === CLASSES ? (
        <ClassRanking />
      ) : isLoading ? (
        <div className="mt-6"><SkeletonList count={5} /></div>
      ) : isError ? (
        <p className="py-16 text-center text-muted-foreground">Уншиж чадсангүй. Дахин оролдоно уу.</p>
      ) : (
        <div key={lobbyId}>
          {podium.length > 0 ? (
            <>
              <Podium top={podium} meId={user?.id} />
              <div className="border-t-4 border-secondary" />
            </>
          ) : (
            <div className="mt-4 rounded-3xl bg-neon-gold px-5 py-6 text-center text-[#241800] lg:flex lg:items-center lg:gap-6 lg:rounded-[2rem] lg:p-8 lg:text-left">
              <Crown className="animate-wiggle mx-auto size-11 flex-shrink-0 lg:mx-0 lg:size-20" fill="currentColor" aria-hidden="true" />
              <div className="lg:flex-1">
                <p className="mt-2 font-display text-2xl font-extrabold leading-tight lg:mt-0 lg:text-3xl">Титэм эзэнгүй байна</p>
                <p className="mt-1.5 text-[15px] leading-snug">Бүгд 0 XP-ээс эхэлж байна. Эхний quest-ийг хийсэн хүн тэргүүлнэ.</p>
              </div>
              <Link href="/quests" className="press mt-4 inline-flex min-h-12 flex-shrink-0 items-center rounded-xl bg-[#241800] px-6 font-bold text-white lg:mt-0">Quest сонгох</Link>
            </div>
          )}

          {above && (
            <p className="mt-4 rounded-xl bg-volt/12 px-4 py-3 text-[15px]">
              Чиний өмнө <span className="font-bold">{above.displayName}</span> байна. Гүйцэхэд{" "}
              <span className="font-display font-bold text-volt tnum">{xpOf(above) - xpOf(list[mine]) + 1} XP</span> дутуу.
            </p>
          )}

          <ol start={podium.length + 1} className="mt-2">
            {list.slice(podium.length).map((e) => (
              <li key={e.id} className="border-b border-border last:border-0">
                <Link
                  href={`/users/${e.username}`}
                  aria-current={e.id === user?.id ? "true" : undefined}
                  className={`flex items-center gap-3 py-3 ${e.id === user?.id ? "-mx-3 rounded-xl bg-secondary px-3" : ""}`}
                >
                  {podium.length > 0 && <span className="w-7 flex-shrink-0 text-center font-display text-[15px] font-bold text-muted-foreground tnum">{xpOf(e) > 0 ? e.rank : ""}</span>}
                  <UserAvatar user={e} size={42} linkToProfile={false} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold leading-tight">{e.displayName}</span>
                    <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                      {e.equippedTitle ? <TitleTag title={e.equippedTitle} /> : <span className="truncate">{e.level}-р түвшин</span>}
                      {e.streak > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-neon-orange">
                          <Flame size={13} fill="currentColor" aria-hidden="true" /> <span className="tnum">{e.streak}</span>
                          <span className="sr-only"> өдөр дараалсан</span>
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="font-display text-base font-bold tnum">{xpOf(e).toLocaleString("en-US")}</span>
                </Link>
              </li>
            ))}
          </ol>

          {list.length < SHORT && (
            <section aria-labelledby="up" className="mt-7 lg:mt-9">
              <h2 id="up" className="font-display text-lg font-bold lg:text-xl">Яаж урагшлах вэ?</h2>
              <EarnList ways={own ? teamWays(own) : XP_WAYS} className="-mx-2.5 mt-1.5 lg:grid lg:grid-cols-2 lg:gap-x-6" />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <>
      <TopBar
        title="Чансаа"
        showBack
        rightAction={
          <Link href="/users" aria-label="Хүн хайх" className="press flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">
            <UserPlus size={20} aria-hidden="true" />
          </Link>
        }
      />
      <Suspense>
        <Leaderboard />
      </Suspense>
    </>
  );
}
