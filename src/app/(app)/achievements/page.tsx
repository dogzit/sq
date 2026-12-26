"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import { Check, Coins, Lock, Zap } from "lucide-react";
import { AchievementCelebration } from "@/components/AchievementCelebration";
import { useAchievements, useUser } from "@/lib/swr";

/** Easy shelves first: a new player sees at once what is within reach. */
const TIERS = [
  { id: "COMMON", mn: "Энгийн", card: "bg-[#3B3656]", text: "text-foreground" },
  { id: "RARE", mn: "Ховор", card: "bg-[#0F4A5C]", text: "text-neon-blue" },
  { id: "EPIC", mn: "Гоц", card: "bg-[#44268A]", text: "text-neon-violet" },
  { id: "LEGENDARY", mn: "Домог", card: "foil bg-[#6B4A00]", text: "text-neon-gold" },
];

interface Achievement {
  id: string;
  name: string;
  description: string;
  iconEmoji: string;
  rarity: string;
  xpReward: number;
  coinReward: number;
}

interface UserAchievement {
  achievementId: string;
  claimed: boolean;
  unlockedAt: string;
}

export default function AchievementsPage() {
  const { achievements, unlocked, isLoading, mutate } = useAchievements();
  const { mutate: mutateUser } = useUser();
  const [claiming, setClaiming] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<Achievement | null>(null);

  const unlockedMap = useMemo(() => {
    const m = new Map<string, UserAchievement>();
    (unlocked as UserAchievement[]).forEach((u) => m.set(u.achievementId, u));
    return m;
  }, [unlocked]);

  const all = achievements as Achievement[];
  const claimable = all.filter((a) => unlockedMap.get(a.id)?.claimed === false);
  const claimedCount = (unlocked as UserAchievement[]).filter((u) => u.claimed).length;
  const share = all.length ? claimedCount / all.length : 0;

  async function handleClaim(ach: Achievement) {
    if (claiming) return;
    setClaiming(ach.id);
    try {
      const res = await fetch("/api/achievements/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ achievementId: ach.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Авч чадсангүй");
        return;
      }
      setCelebrate(ach);
      mutate();
      mutateUser();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setClaiming(null);
    }
  }

  return (
    <>
      <TopBar title="Медаль" showBack />

      <div className="@container mx-auto max-w-xl px-4 py-5 lg:max-w-none lg:px-8">
        <div className="flex items-end justify-between">
          <p className="font-display text-5xl font-black leading-none text-volt tnum">
            {claimedCount}<span className="text-2xl text-muted-foreground">/{all.length}</span>
          </p>
          <p className="text-sm text-muted-foreground">цуглуулсан</p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-secondary">
          <motion.div className="h-full rounded-full bg-volt" initial={{ width: 0 }} animate={{ width: `${share * 100}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
        </div>

        {claimable.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 font-display text-xl font-bold">Авах шагнал</h2>
            <ul className="grid gap-2.5 @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2">
              {claimable.map((ach) => (
                <li key={ach.id} className="foil flex items-center gap-3.5 rounded-2xl bg-neon-gold p-3.5 text-[#241800]">
                  <span className="animate-wiggle text-4xl leading-none" aria-hidden="true">{ach.iconEmoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-tight">{ach.name}</span>
                    <span className="block text-[13px] leading-snug">{ach.description}</span>
                  </span>
                  <button onClick={() => handleClaim(ach)} disabled={claiming === ach.id} className="press relative z-10 min-h-11 flex-shrink-0 rounded-xl bg-[#241800] px-4 font-bold text-white">
                    Авах
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isLoading ? (
          <div className="mt-8 grid grid-cols-2 gap-2.5 @xl:grid-cols-3">
            {Array.from({ length: 9 }, (_, i) => <div key={i} className="skeleton-shimmer h-32 rounded-2xl" />)}
          </div>
        ) : (
          TIERS.map((tier) => {
            const list = all.filter((a) => a.rarity === tier.id);
            if (list.length === 0) return null;
            // Collected medals stand first on their shelf
            list.sort((a, b) => Number(!!unlockedMap.get(b.id)) - Number(!!unlockedMap.get(a.id)));
            return (
              <section key={tier.id} className="mt-9">
                <h2 className={`mb-3 font-display text-xl font-bold ${tier.text}`}>{tier.mn}</h2>
                <ul className="grid grid-cols-2 gap-2.5 @xl:grid-cols-3">
                  {list.map((ach) => {
                    const got = !!unlockedMap.get(ach.id);
                    return (
                      <li key={ach.id} className={`relative flex flex-col rounded-2xl p-3.5 ${got ? `text-white ${tier.card}` : "bg-secondary"}`}>
                        <span className="flex items-center justify-between">
                          <span className={`text-4xl leading-none ${got ? "" : "opacity-45 grayscale"}`} aria-hidden="true">{ach.iconEmoji}</span>
                          {got ? <Check size={20} strokeWidth={3} aria-label="Авсан" /> : <Lock size={17} className="text-muted-foreground" aria-label="Түгжээтэй" />}
                        </span>
                        <span className="mt-3 text-[15px] font-bold leading-tight">{ach.name}</span>
                        <span className={`mt-1 text-[13px] leading-snug ${got ? "text-white/85" : "text-muted-foreground"}`}>{ach.description}</span>
                        <span className={`mt-auto flex items-center gap-3 pt-2.5 text-[13px] font-bold tnum ${got ? "text-white/85" : ""}`}>
                          {ach.xpReward > 0 && <span className="inline-flex items-center gap-1"><Zap size={14} fill="currentColor" aria-hidden="true" /> {ach.xpReward}<span className="sr-only"> XP</span></span>}
                          {ach.coinReward > 0 && <span className="inline-flex items-center gap-1"><Coins size={14} aria-hidden="true" /> {ach.coinReward}<span className="sr-only"> coin</span></span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>

      <AchievementCelebration
        achievement={celebrate}
        onClose={() => setCelebrate(null)}
      />
    </>
  );
}
