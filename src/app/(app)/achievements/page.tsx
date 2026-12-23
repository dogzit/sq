"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import { Check, Coins, Lock, Zap } from "lucide-react";
import Sheet from "@/components/Sheet";
import { AchievementCelebration } from "@/components/AchievementCelebration";
import { useAchievements, useUser } from "@/lib/swr";

const TIERS = [
  { id: "LEGENDARY", mn: "Домог", ring: "border-neon-gold", text: "text-neon-gold" },
  { id: "EPIC", mn: "Гоц", ring: "border-neon-violet", text: "text-neon-violet" },
  { id: "RARE", mn: "Ховор", ring: "border-neon-blue", text: "text-neon-blue" },
  { id: "COMMON", mn: "Энгийн", ring: "border-border", text: "text-muted-foreground" },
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

  const [open, setOpen] = useState<Achievement | null>(null);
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
      <TopBar title="Цол, шагнал" showBack />

      <div className="mx-auto max-w-xl px-4 py-5">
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
            <ul className="space-y-2.5">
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
          <div className="mt-8 grid grid-cols-3 gap-2.5">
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
                <ul className="grid grid-cols-3 gap-2.5">
                  {list.map((ach) => {
                    const got = !!unlockedMap.get(ach.id);
                    return (
                      <li key={ach.id}>
                        <button
                          onClick={() => setOpen(ach)}
                          className={`press flex h-full min-h-32 w-full flex-col items-center gap-2 rounded-2xl border-2 px-2 py-4 text-center ${got ? `bg-secondary ${tier.ring}` : "border-dashed border-border"}`}
                        >
                          {got ? (
                            <span className="text-4xl leading-none" aria-hidden="true">{ach.iconEmoji}</span>
                          ) : (
                            <span className="flex h-10 items-center text-muted-foreground"><Lock size={25} aria-label="Түгжээтэй" /></span>
                          )}
                          <span className={`line-clamp-2 text-[13px] font-semibold leading-tight ${got ? "" : "text-muted-foreground"}`}>{ach.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""}>
        {open && (
          <>
            <p className="text-[17px] leading-relaxed">{open.description}</p>
            <p className="mt-4 flex items-center gap-5 text-lg font-bold tnum">
              {open.xpReward > 0 && <span className="inline-flex items-center gap-1.5 text-volt"><Zap size={20} fill="currentColor" aria-hidden="true" /> {open.xpReward} XP</span>}
              {open.coinReward > 0 && <span className="inline-flex items-center gap-1.5 text-neon-gold"><Coins size={20} aria-hidden="true" /> {open.coinReward}</span>}
              {unlockedMap.get(open.id)?.claimed && <span className="ml-auto inline-flex items-center gap-1.5 text-[15px] text-neon-green"><Check size={19} strokeWidth={3} aria-hidden="true" /> Авсан</span>}
            </p>
          </>
        )}
      </Sheet>

      <AchievementCelebration
        achievement={celebrate}
        onClose={() => setCelebrate(null)}
      />
    </>
  );
}
