"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, ChevronRight, Clock, Hourglass, Lock, RotateCcw, Timer } from "lucide-react";
import { toast } from "sonner";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import Garland from "@/components/event/Garland";
import PillarIcon from "@/components/PillarIcon";
import { splitLeadingEmoji } from "@/components/QuestCard";
import TitleTag from "@/components/TitleTag";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import { everyMinute } from "@/lib/clock";
import { eventWhen, type EventQuest } from "@/lib/events";
import { buzz } from "@/lib/haptics";
import { PILLAR_INFO } from "@/lib/pillars";
import { SHOP_ITEMS } from "@/lib/shop-catalog";
import { fetchJson, useEvent, useUser, type EventProgress } from "@/lib/swr";

type Mine = EventProgress["quests"][number] | undefined;

const STATUS = {
  APPROVED: { label: "Хийсэн", icon: Check },
  PENDING: { label: "Санал хүлээж байна", icon: Hourglass },
  REJECTED: { label: "Татгалзсан", icon: RotateCcw },
} as const;

function EventQuestCard({ quest, mine, live }: { quest: EventQuest; mine: Mine; live: boolean }) {
  const { emoji, rest } = splitLeadingEmoji(quest.title);
  const status = mine?.status ? STATUS[mine.status] : null;
  // A finished one steps back, so the bright cards are the ones to do
  const box = `${mine?.status === "APPROVED" ? "bg-secondary" : "pillar-solid"} relative flex gap-3.5 overflow-hidden rounded-[1.5rem] p-4`;
  const face = (
    <>
      <PillarIcon pillar={quest.pillar} size={130} strokeWidth={1.4} className="absolute -bottom-8 -right-6 opacity-[0.12]" />
      <span className="text-[2.6rem] leading-none" aria-hidden="true">{emoji}</span>
      <span className="relative min-w-0 flex-1">
        <span className="block font-display text-lg font-extrabold leading-tight">{rest}</span>
        <span className="mt-1 block text-sm font-medium leading-snug">{quest.description}</span>
        <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-bold">
          <span className="inline-flex items-center gap-1"><PillarIcon pillar={quest.pillar} size={15} /> {PILLAR_INFO[quest.pillar].mn}</span>
          <span className="inline-flex items-center gap-1 tnum"><Timer size={15} aria-hidden="true" /> {quest.minutes} мин</span>
          {status && <span className="inline-flex items-center gap-1"><status.icon size={16} strokeWidth={3} aria-hidden="true" /> {status.label}</span>}
        </span>
      </span>
      {live ? <ChevronRight size={22} className="relative flex-shrink-0 self-center" aria-hidden="true" /> : <Lock size={18} className="relative flex-shrink-0" aria-hidden="true" />}
    </>
  );
  return (
    <li data-pillar={quest.pillar}>
      {live && mine?.questId ? <Link href={`/quests/${mine.questId}`} className={`press ${box}`}>{face}</Link> : <div className={box}>{face}</div>}
    </li>
  );
}

export default function EventPage() {
  const ready = useSyncExternalStore(everyMinute, () => true, () => false);
  const { event, live, progress, mutate } = useEvent();
  const { user, mutate: mutateUser } = useUser();
  const [busy, setBusy] = useState(false);

  if (!event) {
    return (
      <>
        <TopBar title="Event" showBack />
        <div className="mx-auto max-w-2xl px-4 py-6">
          {ready ? (
            <div className="game-card p-7 text-center">
              <h2 className="font-display text-lg font-bold">Одоо event алга</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">Дараагийнх нь эхлэхээс хэд хоногийн өмнө нүүр хуудсанд гарна.</p>
              <Link href="/dashboard" className="btn-game mt-4">Нүүр рүү</Link>
            </div>
          ) : (
            <div className="skeleton-shimmer h-96 rounded-3xl" />
          )}
        </div>
      </>
    );
  }

  const done = progress?.done ?? 0;
  const me = { displayName: user?.displayName ?? "?", avatarUrl: user?.avatarUrl ?? null };

  async function wear(kind: "frame" | "title", purchaseId: string | null) {
    setBusy(true);
    try {
      await fetchJson(`/api/shop/equip-${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ purchaseId }) });
      await Promise.all([mutateUser(), mutate()]);
      buzz([20, 40, 30]);
      toast.success(purchaseId ? "Зүүлээ" : "Тайллаа");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <TopBar overlay showBack title="Event" />
      <CityScene sky="snow" className="px-4 pb-6 pt-[4.75rem]">
        <div className="mx-auto max-w-md">
          <div className="text-center">
            <h1 className="font-display text-[2.35rem] font-black leading-none [text-shadow:0_3px_14px_rgba(0,0,0,.55)]">{event.name}</h1>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3.5 py-1.5 text-sm font-bold text-[#FFD564]">
              <Clock size={15} aria-hidden="true" /> {eventWhen(event)}
            </p>
          </div>
          <div className="relative mt-1 flex justify-center">
            <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 15 }} className="-translate-x-9">
              <Boss id={event.boss.id} className="h-[280px] w-auto" />
            </motion.div>
            <motion.p
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5, type: "spring", stiffness: 320, damping: 20 }}
              className="absolute right-0 top-16 max-w-[8.2rem] rounded-2xl rounded-bl-sm bg-white px-3 py-2.5 text-[13px] font-semibold leading-snug text-[#16131F] shadow-lg"
            >
              {event.boss.taunts[0]}
            </motion.p>
          </div>
          {/* The right side belongs to the tree of the city */}
          <div className="mt-2 max-w-[15.5rem] [text-shadow:0_2px_10px_rgba(0,0,0,.9)]">
            <p className="font-display text-xl font-extrabold leading-tight">{event.boss.name}</p>
            <p className="mt-1 text-sm font-medium leading-snug">{event.boss.line}</p>
          </div>
        </div>
      </CityScene>

      <div className="mx-auto max-w-2xl space-y-9 px-4 py-7">
        <section>
          <h2 className="font-display text-xl font-bold leading-tight">Гирляндаа асаа</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Quest батлагдах бүрд нэг гэрэл асна</p>
          <Garland lit={done} count={event.quests.length} gifts={event.rewards.map((r) => r.need)} className="mt-4" />
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {event.rewards.map((r) => {
              const item = SHOP_ITEMS.find((i) => i.value === r.value);
              if (!item) return null;
              const frame = item.itemType === "AVATAR_FRAME";
              const mine = progress?.owned[r.value];
              const worn = (frame ? user?.equippedFrameValue : user?.equippedTitle) === r.value;
              return (
                <li key={r.value} className="game-card flex flex-col items-center px-3 pb-4 pt-5 text-center">
                  <span className="flex h-[92px] items-center">
                    {frame ? <UserAvatar user={me} size={76} linkToProfile={false} frameValue={r.value} /> : <TitleTag title={r.value} size="lg" />}
                  </span>
                  <span className="mt-2 text-[15px] font-bold leading-tight">{item.name}</span>
                  <span className="mt-0.5 text-[13px] text-muted-foreground">{frame ? "Хүрээ" : "Цол"}, {r.need} quest</span>
                  {mine && (
                    <button onClick={() => wear(frame ? "frame" : "title", worn ? null : mine)} disabled={busy} className={`mt-3 min-h-11 w-full !px-3 ${worn ? "btn-game-outline" : "btn-game"}`}>
                      {worn ? "Тайлах" : "Зүүх"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-center text-[13px] text-muted-foreground">Зөвхөн энэ event-ээр авна. Дахиж гарахгүй, зарахгүй.</p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold leading-tight">{live ? "Таван quest" : "Юу хийх вэ?"}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{live ? "Дараалал хамаагүй. Гэр бүл, найзаа дууд" : "Эхлэхээс нь өмнө бодож, бэлдэж болно"}</p>
          <ul className="mt-4 space-y-3">
            {event.quests.map((q) => (
              <EventQuestCard key={q.key} quest={q} live={live} mine={progress?.quests.find((p) => p.key === q.key)} />
            ))}
          </ul>
        </section>

        {!!progress?.total && (
          <p className="text-center text-[15px] font-medium">
            Бид нийлээд <span className="font-display text-2xl font-black text-volt tnum">{progress.total}</span> quest хийчихлээ
          </p>
        )}
      </div>
    </div>
  );
}
