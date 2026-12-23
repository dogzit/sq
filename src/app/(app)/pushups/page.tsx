"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import useSWR from "swr";
import { Coins, Lock } from "lucide-react";
import TopBar from "@/components/TopBar";
import { toast } from "sonner";
import { fetchJson, useUser } from "@/lib/swr";

const PushUpCounter = dynamic(() => import("@/components/PushUpCounter"), {
  ssr: false,
  loading: () => (
    <div className="aspect-[3/4] sm:aspect-[4/3] w-full max-w-xl mx-auto rounded-2xl bg-secondary animate-pulse" />
  ),
});

interface PushupStatus {
  unlocked: boolean;
  daysLeft: number;
  nextUnlockAt: string | null;
  lastPushupAt: string | null;
  cooldownDays: number;
  coinsPerRep: number;
  pushupTotalReps: number;
}

const fetcher = (url: string) => fetchJson(url);

const PRESETS = [5, 10, 20, 30];

const fmt = (ts: string | null) => {
  if (!ts) return "";
  const d = new Date(ts);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}-р сарын ${d.getDate()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};

export default function PushUpsPage() {
  const { mutate: mutateUser } = useUser();
  const { data: status, error, mutate: mutateStatus } = useSWR<PushupStatus>(
    "/api/pushups/status",
    fetcher,
  );
  const [target, setTarget] = useState(10);
  const [sessionId, setSessionId] = useState(0);

  function startSession(n: number) {
    setTarget(n);
    setSessionId((s) => s + 1);
  }

  const isLoading = !status;
  const locked = !!status && !status.unlocked;

  const perRep = status?.coinsPerRep ?? 2;

  return (
    <>
      <TopBar title="Суниалт" showBack />

      <div className="mx-auto max-w-xl px-4 py-5">
        {isLoading ? (
          error ? <p className="py-16 text-center text-muted-foreground">Уншиж чадсангүй. Хуудсаа дахин ачаална уу.</p> : <div className="skeleton-shimmer h-96 rounded-3xl" />
        ) : locked ? (
          <div className="py-12 text-center">
            <Lock size={48} strokeWidth={1.7} className="mx-auto text-neon-gold" aria-hidden="true" />
            <h2 className="mt-4 font-display text-3xl font-black leading-tight">Булчин чинь амарч байна</h2>
            <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">
              {status!.daysLeft} хоногийн дараа буюу {fmt(status!.nextUnlockAt)}-д дахин нээгдэнэ.
            </p>
            <p className="mt-6 font-display text-xl font-bold">Нийт <span className="text-volt tnum">{status!.pushupTotalReps}</span> удаа суниалаа</p>
          </div>
        ) : (
          <>
            <h2 className="font-display text-2xl font-extrabold leading-tight">Хэдийг хийж чадах вэ?</h2>
            <p className="mt-1 text-muted-foreground">
              Камер тоолно. Нэг суниалт {perRep} coin.{status!.pushupTotalReps > 0 && ` Өмнө нь нийт ${status!.pushupTotalReps} хийсэн.`}
            </p>
            <div className="mb-4 mt-4 grid grid-cols-4 gap-2.5" role="group" aria-label="Зорилго">
              {PRESETS.map((n) => (
                <button key={n} onClick={() => startSession(n)} aria-pressed={target === n} className={`press rounded-2xl py-3 text-center ${target === n ? "bg-volt text-ink" : "bg-secondary"}`}>
                  <span className="block font-display text-2xl font-black leading-none">{n}</span>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold tnum"><Coins size={14} aria-hidden="true" /> {n * perRep}</span>
                </button>
              ))}
            </div>

            <PushUpCounter
              key={sessionId}
              target={target}
              cooldownDays={status!.cooldownDays}
              onSuccess={({ reps, coinsAwarded }) => {
                toast.success(`${reps} суниалт. ${coinsAwarded} coin нэмэгдлээ.`);
                mutateStatus();
                mutateUser();
              }}
            />

            <h3 className="mb-2 mt-7 font-bold">Зөв тоолуулах</h3>
            <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground marker:text-volt">
              <li>Утсаа хажуу талдаа босоо тавьж, биеэ бүтнээр нь багтаа.</li>
              <li>Мөр, тохой, бугуй гурав зэрэг харагдах ёстой.</li>
              <li>Зорилгодоо хүрмэгц coin автоматаар орно. Дараа нь {status!.cooldownDays} хоног амарна.</li>
            </ul>
          </>
        )}
      </div>
    </>
  );
}
