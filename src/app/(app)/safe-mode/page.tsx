"use client";

import { useEffect, useState } from "react";
import { Coins } from "lucide-react";
import TopBar from "@/components/TopBar";
import CityScene from "@/components/boss/CityScene";
import { useUser } from "@/lib/swr";
import { toast } from "sonner";

const DAYS_OPTIONS = [1, 3, 7];
const COIN_PER_DAY = 50;
const DAILY_XP = 10;

export default function SafeModePage() {
  const { user, mutate } = useUser();
  const [days, setDays] = useState<number>(3);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const isSafeMode = !!user?.isSafeMode;
  const expires = user?.safeModeExpires ? new Date(user.safeModeExpires) : null;
  const stillActive = isSafeMode && expires && expires > now;

  const cost = days * COIN_PER_DAY;
  const userCoins = user?.coins ?? 0;
  const canAfford = userCoins >= cost;

  async function activate() {
    if (!canAfford) { toast.error("Coin хүрэлцэхгүй байна"); return; }
    setSubmitting(true);
    try {
      const res = await fetch("/api/user/safe-mode/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Алдаа гарлаа"); return; }
      toast.success(`${days} хоног амраарай. Streak чинь хэвээр.`);
      mutate();
    } catch {
      toast.error("Сүлжээний алдаа");
    } finally {
      setSubmitting(false);
    }
  }

  const remaining = stillActive ? formatRemaining(expires!.getTime() - now.getTime()) : null;

  return (
    <div className="relative">
      <TopBar showBack overlay title="Амралтын горим" />
      <CityScene sky="clear" className="flex h-80 items-end justify-center pb-3 lg:mx-8 lg:h-72 lg:rounded-[2rem]">
        {/* A tent with someone awake inside while the rest is active */}
        <svg viewBox="0 0 220 120" className="w-64" aria-hidden="true">
          <ellipse cx="110" cy="112" rx="104" ry="7" fill="#05040A" opacity="0.6" />
          <path d="M110 14 L196 112 H24 Z" fill="#8E5CFF" />
          <path d="M110 14 L196 112 H150 Z" fill="#5B32C9" />
          <path d="M110 40 L138 112 H82 Z" fill={stillActive ? "#FFC83D" : "#1B1230"} />
          <path d="M110 40 L110 112 H82 Z" fill={stillActive ? "#FFE08A" : "#120B24"} />
          <path d="M110 14 V4 M24 112 L8 118 M196 112 L212 118" stroke="#F1EFF9" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </CityScene>

      <div className="mx-auto max-w-md px-4 pt-6 lg:grid lg:max-w-none lg:grid-cols-2 lg:gap-10 lg:px-8 lg:pt-8">
        <div>
          {stillActive ? (
            <>
              <h2 className="font-display text-2xl font-extrabold leading-tight">Амарч байна</h2>
              <p className="mt-1 font-display text-4xl font-black text-volt tnum">{remaining}</p>
            </>
          ) : (
            <h2 className="font-display text-2xl font-extrabold leading-tight">Хөдөө явах уу? Дараалсан өдрүүд чинь хүлээнэ.</h2>
          )}
          <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">
            Сүлжээгүй газар явахдаа асаа. Streak тасрахгүй, өдөр бүр {DAILY_XP} XP нэмэгдэнэ. Найзууд чинь чамайг амарч байгааг профайлаас харна.
          </p>
        </div>

        <div className="mt-7 lg:mt-1">
          <h3 className="mb-2 font-bold">{stillActive ? "Хэд хоногоор сунгах вэ?" : "Хэдэн хоног?"}</h3>
          <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Хоног">
            {DAYS_OPTIONS.map((d) => (
              <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`press rounded-2xl py-4 text-center ${days === d ? "bg-volt text-ink" : "bg-secondary"}`}>
                <span className="block font-display text-3xl font-black leading-none">{d}</span>
                <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold tnum"><Coins size={15} aria-hidden="true" /> {d * COIN_PER_DAY}</span>
              </button>
            ))}
          </div>

          <button onClick={activate} disabled={submitting || !canAfford} className="btn-game mt-6 w-full !py-4 text-base">
            {submitting ? "Асааж байна..." : !canAfford ? `${cost - userCoins} coin дутуу` : stillActive ? `${days} хоног сунгах` : `${days} хоног амрах`}
          </button>
        </div>
      </div>
    </div>
  );
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}ө ${hours}ц ${minutes}м`;
  if (hours > 0) return `${hours}ц ${minutes}м ${seconds}с`;
  return `${minutes}м ${seconds}с`;
}
