"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Swords, Trophy } from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import HpBar from "@/components/boss/HpBar";
import WeatherChip from "@/components/boss/WeatherChip";
import UserAvatar from "@/components/UserAvatar";
import { bossOfWeek, tauntFor } from "@/lib/bosses";
import { useWeekKey } from "@/lib/clock";
import { buzz } from "@/lib/haptics";
import { fetchJson, useBoss, useUser, useWeather, type BossBattle } from "@/lib/swr";

function timeLeft(endsAt: string): string {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "дууссан";
  const hours = Math.floor(ms / 3_600_000);
  return hours >= 24 ? `${Math.floor(hours / 24)} өдөр ${hours % 24} цаг` : `${hours} цаг ${Math.floor((ms % 3_600_000) / 60_000)} мин`;
}

function Party({ battle }: { battle: BossBattle }) {
  const top = battle.party.slice(0, 6);
  return (
    <ul className="flex items-end justify-center gap-2.5">
      {top.map((p) => (
        <li key={p.id} className="flex w-11 flex-col items-center gap-1">
          <span className={p.damage > 0 ? "" : "opacity-55 grayscale"}>
            <UserAvatar user={p} size={34} linkToProfile={false} />
          </span>
          <span className={`font-display text-[10px] font-bold leading-none tnum ${p.damage > 0 ? "text-[#C8FF3D]" : "text-white/70"}`}>
            {p.damage}
          </span>
          <span className="sr-only">{p.displayName} цохилт</span>
        </li>
      ))}
      {battle.party.length > top.length && (
        <li className="pb-5 text-xs font-semibold text-white/75">+{battle.party.length - top.length}</li>
      )}
    </ul>
  );
}

/**
 * The boss fight at the top of the home page and of a lobby.
 * `linked` sends a tap on the scene to the lobby.
 */
export default function BossStage({ lobbyId, linked = false }: { lobbyId?: string; linked?: boolean }) {
  const { battle, isLoading, mutate } = useBoss(lobbyId);
  const { mutate: mutateUser } = useUser();
  const { weather } = useWeather();
  const week = useWeekKey();
  const [claiming, setClaiming] = useState(false);
  const [poked, setPoked] = useState(0);

  const boss = battle?.boss ?? bossOfWeek(week);
  const defeated = battle?.defeated ?? false;
  const health = battle ? battle.hp / battle.maxHp : 1;

  async function claim(week?: string) {
    if (!battle) return;
    setClaiming(true);
    try {
      const { reward } = await fetchJson("/api/boss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lobbyId: battle.lobby.id, week }),
      });
      buzz([20, 40, 60]);
      confetti({ particleCount: 140, spread: 100, origin: { y: 0.35 }, colors: ["#C8FF3D", "#FF3D8B", "#FFC83D"], disableForReducedMotion: true });
      toast.success(`+${reward.xp} XP, +${reward.coins} coin`);
      mutate();
      mutateUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Сүлжээний алдаа");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <CityScene sky={weather?.sky} moon="low" tree="tall" className="px-4 pb-4 pt-[4.25rem] lg:mx-8 lg:rounded-[2rem] lg:p-9">
      {/* On a computer the boss stands at the right, and its name, health and the party at the left */}
      <div className="mx-auto max-w-2xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="flex items-start justify-between gap-3 lg:block">
          <div className="min-w-0">
            <h2 className="font-display text-[2rem] font-extrabold leading-none [text-shadow:0_2px_12px_rgba(0,0,0,.45)] lg:text-6xl lg:font-black">{boss.name}</h2>
            <p className="mt-1.5 text-[13px] font-medium leading-snug text-white/85 [text-shadow:0_1px_6px_rgba(0,0,0,.6)] lg:mt-3 lg:text-lg">
              {defeated ? "Энэ долоо хоногт ялагдсан" : boss.line}
            </p>
          </div>
          <div className="flex flex-shrink-0 flex-col items-end gap-1.5 text-[11px] font-semibold lg:mt-5 lg:flex-row lg:items-center lg:gap-2 lg:text-[13px]">
            {battle && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-sm" suppressHydrationWarning>
                <Clock size={12} aria-hidden="true" /> {timeLeft(battle.endsAt)}
              </span>
            )}
            <WeatherChip />
          </div>
        </div>

        <div className="relative mt-1 flex justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <button
            type="button"
            onClick={() => {
              setPoked((n) => n + 1);
              buzz(10);
            }}
            aria-label={`${boss.name} дээр дарах`}
            className="relative h-[236px] w-[180px] -translate-x-9 outline-offset-4 lg:h-[21.5rem] lg:w-[16.5rem] lg:translate-x-12"
          >
            <Boss
              key={poked % 2}
              id={boss.id}
              mood={defeated ? "defeated" : poked ? "hit" : "idle"}
              health={health}
              className="mx-auto h-full w-auto"
            />
          </button>
          {!isLoading && (
            <AnimatePresence mode="wait">
              <motion.p
                key={defeated ? "win" : tauntFor(boss, battle?.hp ?? 1, battle?.maxHp ?? 1)}
                initial={{ opacity: 0, scale: 0.85, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: 0.35, type: "spring", stiffness: 320, damping: 22 }}
                className="absolute right-0 top-9 max-w-[7.6rem] rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-[12px] font-semibold leading-snug text-[#16131F] shadow-lg lg:left-0 lg:right-auto lg:top-16 lg:max-w-[9.5rem] lg:rounded-bl-2xl lg:rounded-br-sm lg:px-4 lg:py-3 lg:text-[15px]"
              >
                {defeated ? "Дараа долоо хоногт... эргэж ирнэ ээ..." : tauntFor(boss, battle?.hp ?? 1, battle?.maxHp ?? 1)}
              </motion.p>
            </AnimatePresence>
          )}
        </div>

        {battle ? (
          <div className="mt-3 space-y-3 lg:mt-8 lg:self-end">
            <HpBar hp={battle.hp} max={battle.maxHp} className="lg:!h-7" />
            {battle.unclaimed && (
              <button onClick={() => claim(battle.unclaimed!.week)} disabled={claiming} className="btn-game btn-gold foil w-full">
                <Trophy size={17} className="mr-1.5 inline -translate-y-px" aria-hidden="true" />
                {battle.unclaimed.name} ялсан шагнал: {battle.unclaimed.reward.xp} XP, {battle.unclaimed.reward.coins} coin
              </button>
            )}
            {battle.canClaim ? (
              <button onClick={() => claim()} disabled={claiming} className="btn-game btn-gold foil w-full">
                <Trophy size={17} className="mr-1.5 inline -translate-y-px" aria-hidden="true" />
                Шагналаа ав: {battle.reward.xp} XP, {battle.reward.coins} coin
              </button>
            ) : (
              <div className="rounded-2xl bg-black/45 px-3 pb-2.5 pt-2 backdrop-blur-sm lg:px-5 lg:pb-4 lg:pt-3">
                <div className="mb-2 flex items-center justify-between gap-3 text-[12px] font-semibold lg:mb-3 lg:text-[15px]">
                  <span className="truncate">{battle.lobby.name}</span>
                  {linked ? (
                    <Link href={`/lobbies/${battle.lobby.id}`} className="-my-2 flex-shrink-0 py-2 text-[#C8FF3D] underline-offset-4 hover:underline">
                      Баг руугаа
                    </Link>
                  ) : (
                    <span className="inline-flex flex-shrink-0 items-center gap-1 text-white/85">
                      <Swords size={13} aria-hidden="true" /> {battle.hits} цохилт
                    </span>
                  )}
                </div>
                <Party battle={battle} />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 min-h-[7.5rem] rounded-2xl bg-black/45 p-4 text-center backdrop-blur-sm lg:mt-8 lg:max-w-md lg:self-end lg:p-6 lg:text-left">
            {isLoading ? (
              <p className="py-6 text-sm text-white/75">Уншиж байна</p>
            ) : (
              <>
                <p className="text-sm font-semibold lg:font-display lg:text-xl lg:font-bold">Ганцаараа ялахгүй. Багаа цуглуул.</p>
                <p className="mx-auto mt-1 max-w-[17rem] text-[13px] leading-snug text-white/80 lg:mx-0 lg:mt-2 lg:max-w-none lg:text-[15px]">
                  Багийн quest батлагдах бүрд {boss.name} цохиулна.
                </p>
                <Link href="/lobbies" className="btn-game mt-3 lg:mt-4">
                  Багтай болох
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </CityScene>
  );
}
