"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { Check, ChevronRight, Coins, Dumbbell, Flame, Gift, Vote } from "lucide-react";
import TopBar from "@/components/TopBar";
import BossStage from "@/components/boss/BossStage";
import CityCard from "@/components/city/CityCard";
import ContestCard from "@/components/contest/ContestCard";
import CountUp from "@/components/CountUp";
import EventCard from "@/components/event/EventCard";
import HolidayCard from "@/components/holiday/HolidayCard";
import PairCard from "@/components/pair/PairCard";
import PulseCard from "@/components/PulseCard";
import PushPermissionPrompt from "@/components/PushPermissionPrompt";
import QuestCard, { questRank, sortQuestsByDoneLast } from "@/components/QuestCard";
import QuestDeck, { QuestHand } from "@/components/QuestDeck";
import RecapBanner from "@/components/recap/RecapBanner";
import SecretCard from "@/components/secret/SecretCard";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import { fetchJson, useCheckIn, useLobbies, useQuests, useUser } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";
import { calculateLevel, levelProgress, xpToNextLevel } from "@/lib/utils";

interface PushupStatusLite {
  unlocked: boolean;
  daysLeft: number;
  coinsPerRep: number;
}

const getJson = (url: string) => fetchJson(url);
const WEEK = [1, 2, 3, 4, 5, 6, 7];

/** Level, streak and coins on one line. */
function PlayerBar({ user }: { user: any }) {
  const level = calculateLevel(user.xp);
  const share = levelProgress(user.xp);
  return (
    <Link href="/profile" className="press flex items-center gap-3.5">
      <UserAvatar user={user} size={50} linkToProfile={false} ring />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[15px] font-bold">{user.displayName}</span>
          <span className="flex-shrink-0 text-xs font-medium text-muted-foreground tnum">
            {xpToNextLevel(user.xp)} XP дутуу
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-volt px-1 font-display text-xs font-extrabold text-[#14170A] tnum">{level}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <motion.div
              className="h-full origin-left rounded-full bg-volt"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: share }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>
      </div>
      <div className="flex flex-shrink-0 flex-col items-end gap-1 font-display text-[13px] font-bold">
        <span className="inline-flex items-center gap-1 text-neon-gold">
          <Coins size={15} aria-hidden="true" /> <CountUp value={user.coins ?? 0} from={user.coins ?? 0} />
        </span>
        <span className={`inline-flex items-center gap-1 tnum ${user.streak > 0 ? "text-neon-orange" : "text-muted-foreground"}`}>
          <Flame size={15} fill={user.streak > 0 ? "currentColor" : "none"} aria-hidden="true" /> {user.streak}
          <span className="sr-only">хоног дараалсан</span>
        </span>
      </div>
    </Link>
  );
}

function CheckIn() {
  const { mutate: mutateUser } = useUser();
  const { checkedInToday, pendingReward, pendingXpReward, streak, isLoading, mutate } = useCheckIn();
  const [busy, setBusy] = useState(false);
  if (isLoading) return <div className="skeleton-shimmer h-[7.4rem] rounded-[1.25rem]" />;

  const filled = Math.min(streak, 7);
  // The day that is claimed next. From day 8 on, the last slot stays the live one.
  const next = checkedInToday ? 0 : Math.min(filled + 1, 7);

  async function claim() {
    setBusy(true);
    try {
      const data = await fetchJson("/api/checkin", { method: "POST" });
      buzz([15, 30, 15]);
      confetti({ particleCount: 50, spread: 70, startVelocity: 28, origin: { y: 0.6 }, colors: ["#FFC83D", "#C8FF3D"], disableForReducedMotion: true });
      toast.success(`+${data.reward} coin, +${data.xpReward} XP`);
      mutate();
      mutateUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Сүлжээний алдаа гарлаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="game-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold">{streak > 0 ? `${streak} хоног дараалсан` : "Өдрийн бэлэг"}</h2>
          <p className="text-[13px] text-muted-foreground">
            {checkedInToday ? "Өнөөдрийнхийг авсан. Маргааш дахин ирээрэй" : `Өнөөдөр: ${pendingReward} coin, ${pendingXpReward} XP`}
          </p>
        </div>
        {!checkedInToday && (
          <button onClick={claim} disabled={busy} className="btn-game btn-gold inline-flex flex-shrink-0 items-center gap-1.5 !px-4 !py-3">
            <Gift size={18} aria-hidden="true" /> Авах
          </button>
        )}
      </div>
      <ol className="mt-3.5 grid grid-cols-7 gap-1.5" aria-hidden="true">
        {WEEK.map((d) => {
          const on = d <= filled && d !== next;
          return (
            <li
              key={d}
              className={`relative flex h-9 items-center justify-center rounded-xl font-display text-xs font-bold ${
                on ? "bg-neon-gold text-[#241800]" : d === next ? "bg-secondary text-neon-gold ring-2 ring-neon-gold" : "bg-secondary text-muted-foreground"
              }`}
            >
              {on ? (
                <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18, delay: d * 0.03 }}>
                  <Check size={17} strokeWidth={3.5} />
                </motion.span>
              ) : d === 7 ? (
                <Gift size={16} />
              ) : (
                d
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StreakRescue() {
  const { mutate: mutateUser } = useUser();
  const { mutate: mutateCheckIn } = useCheckIn();
  const { data: recovery, mutate } = useSWR<{
    eligible: boolean;
    streak?: number;
    daysMissed?: number;
    price?: number;
    canAfford?: boolean;
  }>("/api/checkin/recover-streak", getJson);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!recovery?.eligible) return null;

  async function rescue() {
    setBusy(true);
    try {
      const data = await fetchJson("/api/checkin/recover-streak", { method: "POST" });
      toast.success(`${data.streak} хоног сэргэлээ!`);
      mutate();
      mutateUser();
      mutateCheckIn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Сэргээж чадсангүй");
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  return (
    <section className="game-card flex items-center gap-3 !border-neon-orange/60 p-4">
      <Flame size={30} className="flex-shrink-0 text-neon-orange" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h2 className="text-[15px] font-bold">{recovery.streak} хоног чинь унтарч байна</h2>
        <p className="text-[13px] text-muted-foreground">
          {recovery.daysMissed} өдөр алгассан. {recovery.price} coin-оор сэргээнэ
        </p>
      </div>
      <button
        onClick={() => (asking ? rescue() : setAsking(true))}
        disabled={busy || !recovery.canAfford}
        className="btn-game-outline flex-shrink-0 !px-4 !py-3"
      >
        {!recovery.canAfford ? "Coin дутуу" : asking ? `${recovery.price} coin төлөх` : "Сэргээх"}
      </button>
    </section>
  );
}

export default function DashboardPage() {
  const { user } = useUser();
  const { quests, isLoading: questsLoading } = useQuests();
  const { lobbies } = useLobbies();
  const { data: pushups } = useSWR<PushupStatusLite>("/api/pushups/status", getJson);
  const wide = useWide();

  // What to say when there is nothing left to pick
  const empty =
    quests.length > 0
      ? { title: "Өнөөдрийнхийг дуусгалаа", text: "Маргааш өглөө шинэ quest ирнэ. Одоо утсаа тавиад амар.", href: "/feed", action: "Найзууд юу хийсэн бэ?" }
      : lobbies.length > 0
        ? { title: "Өнөөдрийн quest хараахан алга", text: "Шинэ quest өглөө 7 цагт ирнэ. Тэр болтол өөртөө нэгийг зохиолгоорой.", href: "/quests/for-me", action: "Надад нэгийг зохио" }
        : { title: "Quest алга байна", text: "Багтай болмогц өдөр бүр шинэ quest ирнэ.", href: "/lobbies", action: "Багтай болох" };
  // The quests of an event have their own page. Here stands what is new today.
  const open = quests.filter((q: any) => questRank(q) === 0 && !q.eventId);
  const waiting = sortQuestsByDoneLast(quests.filter((q: any) => questRank(q) === 1));
  const toVote = quests.filter((q: any) => (q._count?.submissions ?? 0) > 0);
  const votes = toVote.reduce((n: number, q: any) => n + q._count.submissions, 0);

  // A phone shows one column, in the order of the numbers. A computer shows the two groups side by side,
  // and a small one puts the cards of the second group in two columns under the quests.
  return (
    <div className="relative">
      <TopBar overlay title="SideQuest" wideTitle={user ? `Сайн уу, ${user.displayName}!` : "Нүүр"} />
      <BossStage linked />

      <div className="mx-auto flex max-w-2xl flex-col gap-7 px-4 py-5 lg:max-w-none lg:px-8 lg:py-8 xl:grid xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-8">
        <div className="contents xl:flex xl:flex-col xl:gap-8">
          {votes > 0 && (
            <Link
              href={toVote.length === 1 ? `/quests/${toVote[0].id}` : "/quests"}
              className="press order-6 flex items-center gap-3 rounded-[1.25rem] bg-neon-pink p-4 text-[#22000E] lg:order-none"
            >
              <Vote size={26} className="flex-shrink-0" aria-hidden="true" />
              <span className="flex-1 text-[15px] font-bold leading-snug">{votes} найз чиний саналыг хүлээж байна</span>
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
          )}

          <section className="order-7 lg:order-none">
            <div className="mb-3 flex items-baseline justify-between lg:mb-4">
              <h2 className="font-display text-lg font-bold lg:text-xl">Өнөөдөр юу хийх вэ?</h2>
              <Link href="/quests" className="-my-2 py-2 text-sm font-semibold text-volt">
                Бүгд
              </Link>
            </div>
            {questsLoading ? (
              <div className="skeleton-shimmer h-[19rem] rounded-[1.75rem] lg:h-[17rem]" />
            ) : open.length > 0 ? (
              wide ? <QuestHand quests={open.slice(0, 6)} /> : <QuestDeck quests={open} />
            ) : (
              <div className="game-card p-6 text-center">
                <h3 className="font-display text-base font-bold">{empty.title}</h3>
                <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">{empty.text}</p>
                <Link href={empty.href} className="btn-game mt-4">{empty.action}</Link>
              </div>
            )}
          </section>

          <div className="order-3 empty:hidden lg:order-none"><ContestCard /></div>
          <div className="order-4 empty:hidden lg:order-none"><RecapBanner /></div>

          {waiting.length > 0 && (
            <section className="order-11 lg:order-1 xl:order-none">
              <h2 className="mb-3 font-display text-lg font-bold lg:text-xl">Батлагдахыг хүлээж буй</h2>
              <div className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                {waiting.slice(0, wide ? 4 : 3).map((q: any) => (
                  <QuestCard key={q.id} quest={q} />
                ))}
              </div>
            </section>
          )}

          <div className="order-12 empty:hidden lg:order-1 xl:order-none"><PulseCard /></div>
        </div>

        <div className="contents lg:block lg:columns-2 lg:gap-5 lg:*:mb-5 lg:*:break-inside-avoid xl:flex xl:columns-auto xl:flex-col xl:*:mb-0">
          {/* On a computer the side menu says all this */}
          <div className="order-1 lg:hidden">
            {user ? <PlayerBar user={user} /> : <div className="skeleton-shimmer h-[3.1rem] rounded-2xl" />}
          </div>
          <div className="order-7 empty:hidden"><HolidayCard /></div>
          <div className="order-8"><CheckIn /></div>
          <div className="order-9 empty:hidden"><StreakRescue /></div>
          <div className="order-5 empty:hidden"><PairCard /></div>
          <div className="order-5 grid gap-3 empty:hidden"><SecretCard /></div>
          <div className="order-2 empty:hidden"><EventCard /></div>
          <div className="order-10 empty:hidden"><CityCard /></div>

          {pushups?.unlocked && (
            <Link href="/pushups" className="game-card order-12 flex items-center gap-3 p-4">
              <Dumbbell size={28} className="flex-shrink-0 text-volt" aria-hidden="true" />
              <span className="flex-1">
                <span className="block text-[15px] font-bold">Камер тоолдог суниалт</span>
                <span className="block text-[13px] text-muted-foreground">Нэг суниалт {pushups.coinsPerRep} coin</span>
              </span>
              <ChevronRight size={20} className="text-muted-foreground" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      <PushPermissionPrompt />
    </div>
  );
}
