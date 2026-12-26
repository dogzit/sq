"use client";

import Link from "next/link";
import { Check, Clock, Globe, Heart, Hourglass, Sparkles, Timer, Users, X, Zap } from "lucide-react";
import PillarIcon from "@/components/PillarIcon";
import { eventById } from "@/lib/events";
import { DIFFICULTY_BOLTS, DIFFICULTY_MN, PILLAR_INFO, pillarOf } from "@/lib/pillars";

export function formatTimeLeft(expiresAt: string) {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Дууссан";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h >= 48) return `${Math.floor(h / 24)} өдөр`;
  return h > 0 ? `${h}ц ${m}м` : `${m} мин`;
}

// Extracts the leading emoji (incl. ZWJ-sequences and variation selectors) from a string.
export function splitLeadingEmoji(text: string): { emoji: string | null; rest: string } {
  if (!text) return { emoji: null, rest: text };
  const trimmed = text.trimStart();
  const match = trimmed.match(
    /^(\p{Extended_Pictographic}(?:️)?(?:‍\p{Extended_Pictographic}(?:️)?)*)\s*/u,
  );
  if (!match) return { emoji: null, rest: text };
  return { emoji: match[1], rest: trimmed.slice(match[0].length) };
}

// NONE → PENDING → REJECTED → APPROVED (done sinks to bottom).
export function questRank(q: any): number {
  const s = q.submissions?.[0]?.vetoStatus ?? "NONE";
  if (s === "APPROVED") return 3;
  if (s === "REJECTED") return 2;
  if (s === "PENDING") return 1;
  return 0;
}

export function sortQuestsByDoneLast(quests: any[]): any[] {
  return [...quests].sort((a, b) => {
    const r = questRank(a) - questRank(b);
    if (r !== 0) return r;
    return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
  });
}

/** One to four bolts, with the word for screen readers. */
export function Difficulty({ level, size = 12 }: { level: string; size?: number }) {
  const bolts = DIFFICULTY_BOLTS[level] ?? 1;
  return (
    <span className="inline-flex items-center" title={DIFFICULTY_MN[level]}>
      {[1, 2, 3, 4].map((i) => (
        <Zap key={i} size={size} aria-hidden="true" strokeWidth={2} className={i <= bolts ? "" : "opacity-25"} fill={i <= bolts ? "currentColor" : "none"} />
      ))}
      <span className="sr-only">{DIFFICULTY_MN[level] ?? level}</span>
    </span>
  );
}

const STATUS = {
  PENDING: { label: "Санал хүлээж байна", icon: Hourglass, cls: "text-neon-gold" },
  APPROVED: { label: "Батлагдсан", icon: Check, cls: "text-neon-green" },
  REJECTED: { label: "Татгалзсан", icon: X, cls: "text-neon-red" },
} as const;

export default function QuestCard({ quest }: { quest: any }) {
  const sub = quest.submissions?.[0];
  const status = (sub?.vetoStatus ?? null) as keyof typeof STATUS | null;
  const done = status === "APPROVED";
  const votesToCast = quest._count?.submissions ?? 0;
  const pillar = pillarOf(quest);
  const { emoji, rest } = splitLeadingEmoji(quest.title);
  const StatusIcon = status ? STATUS[status].icon : null;
  const event = eventById(quest.eventId);

  return (
    <Link href={`/quests/${quest.id}`} data-pillar={pillar} className="block h-full">
      <article className={`game-card pillar-card relative h-full p-3.5 ${done ? "opacity-60" : ""}`}>
        <div className="flex items-start gap-3">
          <div className="pillar-solid relative flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-2xl">
            {emoji ?? <PillarIcon pillar={pillar} size={24} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[15px] font-bold leading-snug">{rest || quest.title}</h3>
              {!quest.forUserId && <span className="pillar-text flex-shrink-0 font-display text-sm font-bold tnum">+{quest.xpReward}</span>}
            </div>
            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{quest.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
              <span className="pillar-text inline-flex items-center gap-1 font-semibold">
                <PillarIcon pillar={pillar} size={13} /> {quest.pillar ? PILLAR_INFO[pillar].mn : "Чөлөөт"}
              </span>
              <Difficulty level={quest.difficulty} />
              {quest.minutes > 0 && (
                <span className="inline-flex items-center gap-1 tnum">
                  <Timer size={13} aria-hidden="true" /> {quest.minutes} мин
                </span>
              )}
              <span className="inline-flex items-center gap-1 tnum">
                <Clock size={13} aria-hidden="true" /> {formatTimeLeft(quest.expiresAt)}
              </span>
              {quest.lobby !== undefined && <span className="inline-flex min-w-0 items-center gap-1">
                {quest.pairId ? <Heart size={13} fill="currentColor" aria-hidden="true" /> : quest.forUserId ? <Sparkles size={13} aria-hidden="true" /> : quest.lobby?.name ? <Users size={13} aria-hidden="true" /> : <Globe size={13} aria-hidden="true" />}
                <span className="max-w-32 truncate">{quest.pairId ? "Та хоёрын болзоо" : quest.forUserId ? "Зөвхөн чамд" : quest.lobby?.name ?? "Нийтийн"}</span>
              </span>}
            </div>
            {(status || votesToCast > 0 || event || quest.questType === "EMERGENCY") && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
                {quest.questType === "EMERGENCY" && (
                  <span className="rounded-full bg-neon-red px-2.5 py-1 text-[#2A0006]">Яаралтай</span>
                )}
                {event && <span className="rounded-full bg-[#8E1030] px-2.5 py-1 text-white">{event.name}</span>}
                {status && StatusIcon && (
                  <span className={`inline-flex items-center gap-1 ${STATUS[status].cls}`}>
                    <StatusIcon size={14} strokeWidth={2.6} aria-hidden="true" /> {STATUS[status].label}
                  </span>
                )}
                {votesToCast > 0 && (
                  <span className="rounded-full bg-neon-pink px-2.5 py-1 text-[#22000E]">{votesToCast} санал чамайг хүлээж байна</span>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
