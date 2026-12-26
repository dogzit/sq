"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import EmptyState from "@/components/EmptyState";
import MediaThumb from "@/components/MediaThumb";
import PastSeasons from "@/components/PastSeasons";
import QuestsNext from "@/components/QuestsNext";
import TopBar from "@/components/TopBar";
import { fetchJson } from "@/lib/swr";
import { SkeletonList } from "@/components/Skeleton";
import { splitLeadingEmoji } from "@/components/QuestCard";
import { CircleCheck, CircleX, Hourglass, Images, Play, Zap } from "lucide-react";
import { formatTimeAgo } from "@/lib/utils";

interface Submission {
  id: string;
  mediaUrl: string;
  extraMediaUrls: string[];
  mediaType: "IMAGE" | "VIDEO";
  caption: string | null;
  vetoStatus: "PENDING" | "APPROVED" | "REJECTED";
  xpAwarded: number;
  coinsAwarded: number;
  approveCount: number;
  rejectCount: number;
  createdAt: string;
  quest: { id: string; title: string; difficulty: string; xpReward: number } | null;
}

const STATUS = {
  APPROVED: { label: "Батлагдсан", color: "text-volt", icon: CircleCheck },
  PENDING: { label: "Хүлээж буй", color: "text-neon-gold", icon: Hourglass },
  REJECTED: { label: "Татгалзсан", color: "text-neon-red", icon: CircleX },
};

export default function HistoryPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "APPROVED" | "PENDING" | "REJECTED">("ALL");

  useEffect(() => {
    fetchJson("/api/submissions")
      .then((d) => setSubmissions(d.submissions || []))
      .catch(() => toast.error("Уншиж чадсангүй. Дахин оролдоно уу"))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    filter === "ALL" ? submissions : submissions.filter((s) => s.vetoStatus === filter);

  const approved = submissions.filter((s) => s.vetoStatus === "APPROVED");
  const totalXp = approved.reduce((sum, s) => sum + s.xpAwarded, 0);

  return (
    <>
      <TopBar title="Quest-ийн түүх" showBack />

      <div className="@container mx-auto max-w-xl px-4 py-5 lg:max-w-none lg:px-8">
        {(loading || submissions.length > 0) && (
          <>
            <p className="font-display text-2xl font-extrabold leading-tight">
              <span className="text-volt tnum">{approved.length}</span> quest, <span className="text-volt tnum">{totalXp.toLocaleString("en-US")}</span> XP
            </p>

            <div className="hide-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0" role="group" aria-label="Шүүлтүүр">
              {(["ALL", "APPROVED", "PENDING", "REJECTED"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                  className={`press min-h-11 whitespace-nowrap rounded-xl px-4 text-sm font-semibold ${filter === f ? "bg-volt text-ink" : "bg-secondary text-secondary-foreground"}`}
                >
                  {f === "ALL" ? "Бүгд" : STATUS[f].label}
                </button>
              ))}
            </div>
          </>
        )}

        {loading ? (
          <div className="mt-4"><SkeletonList count={4} /></div>
        ) : submissions.length === 0 ? (
          <EmptyState title="Түүх чинь эхлээгүй байна" text="Илгээсэн quest бүр зураг, санал, XP-тэйгээ энд үлдэнэ.">
            <Link href="/quests" className="btn-game">Эхний quest-ээ сонгох</Link>
          </EmptyState>
        ) : filtered.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">Ийм төлөвтэй quest алга.</p>
        ) : (
          <ul className="split-list mt-3">
            {filtered.map((s) => {
              const { label, color, icon: Icon } = STATUS[s.vetoStatus];
              const more = s.extraMediaUrls?.length ?? 0;
              return (
                <li key={s.id} className="border-b border-border last:border-0">
                  <Link href={s.quest ? `/quests/${s.quest.id}` : "/quests"} className="flex items-center gap-4 py-3.5">
                    <span className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-2xl bg-black">
                      <MediaThumb url={s.mediaUrl} type={s.mediaType} px={240} />
                      {s.mediaType === "VIDEO" && <Play size={24} fill="#fff" className="absolute inset-0 m-auto text-white drop-shadow" aria-hidden="true" />}
                      {more > 0 && <span className="absolute bottom-1 right-1 inline-flex items-center gap-1 rounded-md bg-black/80 px-1.5 text-xs font-bold text-white"><Images size={12} aria-hidden="true" /> {more + 1}</span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-bold leading-snug">{s.quest ? splitLeadingEmoji(s.quest.title).rest : "Устсан quest"}</span>
                      <span className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${color}`}>
                        <Icon size={16} aria-hidden="true" /> {label}
                        {s.vetoStatus === "APPROVED" && <span className="ml-1 inline-flex items-center gap-0.5 tnum"><Zap size={14} fill="currentColor" aria-hidden="true" />{s.xpAwarded}</span>}
                        {s.vetoStatus === "PENDING" && <span className="font-medium text-muted-foreground tnum">{s.approveCount} тийм, {s.rejectCount} үгүй</span>}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-muted-foreground">{formatTimeAgo(new Date(s.createdAt))}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && <PastSeasons />}
        {!loading && submissions.length === 0 && <QuestsNext className="mt-8" />}
      </div>
    </>
  );
}
