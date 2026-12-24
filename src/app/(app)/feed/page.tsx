"use client";

import { useMemo } from "react";
import useSWRInfinite from "swr/infinite";
import Link from "next/link";
import { Medal, RotateCw, Users, Zap } from "lucide-react";
import TopBar from "@/components/TopBar";
import Boss from "@/components/boss/Boss";
import PillarIcon from "@/components/PillarIcon";
import SafetyMenu from "@/components/SafetyMenu";
import UserAvatar from "@/components/UserAvatar";
import { FadeIn } from "@/components/AnimatedList";
import { fitWidth } from "@/lib/media-url";
import { pillarOf } from "@/lib/pillars";
import { fetchJson } from "@/lib/swr";
import { formatTimeAgo } from "@/lib/utils";

type UserLite = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  equippedFrameValue?: string | null;
};

type FeedEvent =
  | {
      kind: "submission";
      id: string;
      at: string;
      user: UserLite;
      quest: { id: string; title: string; pillar: string | null; open: boolean } | null;
      mediaUrl: string;
      mediaType: "IMAGE" | "VIDEO";
      xpAwarded: number;
      caption: string | null;
    }
  | {
      kind: "achievement";
      id: string;
      at: string;
      user: UserLite;
      achievement: { name: string; iconEmoji: string; rarity: string };
    };

type FeedPage = { events: FeedEvent[]; nextCursor: string | null };

function getKey(pageIndex: number, previous: FeedPage | null) {
  if (previous && previous.nextCursor === null) return null; // exhausted
  if (pageIndex === 0) return "/api/feed";
  if (!previous?.nextCursor) return null;
  return `/api/feed?cursor=${encodeURIComponent(previous.nextCursor)}`;
}

/** One week of friends. It has an end, and it never loads more by itself. */
export default function FeedPage() {
  const { data, error, setSize, isLoading, isValidating, mutate } = useSWRInfinite<FeedPage>(
    getKey,
    (url: string) => fetchJson(url),
    { revalidateFirstPage: false, revalidateOnFocus: false, keepPreviousData: true },
  );

  const events = useMemo(() => (data ?? []).flatMap((p) => p?.events ?? []), [data]);
  const hasMore = !!data?.[data.length - 1]?.nextCursor;

  return (
    <>
      <TopBar
        title="Найзуудын долоо хоног"
        showBack
        rightAction={
          <button onClick={() => mutate()} aria-label="Шинэчлэх" className="press flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">
            <RotateCw size={19} aria-hidden="true" className={isValidating ? "animate-spin" : ""} />
          </button>
        }
      />

      <div className="mx-auto max-w-xl px-4 py-5">
        {isLoading && events.length === 0 ? (
          <FeedSkeleton />
        ) : error && events.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">Уншиж чадсангүй. Дээрх сумыг дарж дахин оролдоно уу.</p>
        ) : events.length === 0 ? (
          <div className="py-10 text-center">
            <Users size={44} strokeWidth={1.6} className="mx-auto text-muted-foreground" aria-hidden="true" />
            <h2 className="mt-4 font-display text-xl font-bold">Энэ долоо хоногт чимээгүй байна</h2>
            <p className="mx-auto mt-2 max-w-xs text-muted-foreground">Найзууд чинь quest хиймэгц зураг нь энд гарна. Эхнийх нь чи болж ч болно.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/quests" className="btn-game">Quest сонгох</Link>
              <Link href="/users" className="btn-game-outline">Найз олох</Link>
            </div>
          </div>
        ) : (
          <>
            <ul className="space-y-8">
              {events.map((e) => (
                <li key={e.id}>
                  <FadeIn>{e.kind === "submission" ? <Shot event={e} onBlocked={() => mutate()} /> : <Badge event={e} />}</FadeIn>
                </li>
              ))}
            </ul>

            {hasMore ? (
              <button onClick={() => setSize((s) => s + 1)} disabled={isValidating} className="btn-game-outline mt-8 w-full">
                {isValidating ? "Уншиж байна..." : "Цааш үзэх"}
              </button>
            ) : (
              <div className="mt-12 flex items-center justify-center gap-4 pb-4">
                <Boss id="SCROLL" mood="defeated" health={0} className="h-24 w-auto flex-shrink-0" />
                <div>
                  <p className="font-display text-lg font-bold leading-tight">Дууслаа. Цааш юу ч байхгүй.</p>
                  <p className="mt-1 text-sm text-muted-foreground">Скролл үүнд дургүй. Одоо утсаа тавьж болно.</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

function Shot({ event: e, onBlocked }: { event: Extract<FeedEvent, { kind: "submission" }>; onBlocked: () => void }) {
  const pillar = pillarOf({ pillar: e.quest?.pillar });
  const title = e.quest && (
    <span className="flex items-start gap-2">
      <PillarIcon pillar={pillar} size={19} className="pillar-text mt-0.5 flex-shrink-0" /> {e.quest.title}
    </span>
  );
  return (
    <article data-pillar={pillar}>
      <div className="mb-3 flex items-center gap-3">
        <UserAvatar user={e.user} size={40} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold leading-tight">{e.user.displayName}</div>
          <div className="text-[13px] text-muted-foreground">{formatTimeAgo(new Date(e.at))}</div>
        </div>
        <span className="inline-flex items-center gap-1 font-display text-sm font-bold text-volt">
          <Zap size={15} fill="currentColor" aria-hidden="true" /> +{e.xpAwarded}
        </span>
        <SafetyMenu kind="SUBMISSION" subjectId={e.id.replace(/^sub_/, "")} person={e.user} onBlocked={onBlocked} className="-ml-1 -mr-2 h-11 w-9" />
      </div>
      <div className="overflow-hidden rounded-2xl bg-black">
        {e.mediaType === "VIDEO" ? (
          <video src={e.mediaUrl} className="max-h-[30rem] w-full object-contain" controls playsInline preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fitWidth(e.mediaUrl)} alt={e.quest ? `${e.quest.title}: ${e.user.displayName}` : ""} className="max-h-[30rem] w-full object-cover" loading="lazy" decoding="async" />
        )}
      </div>
      {e.quest && (
        <h2 className="mt-3 font-bold leading-snug">
          {e.quest.open ? <Link href={`/quests/${e.quest.id}`} className="hover:underline">{title}</Link> : title}
        </h2>
      )}
      {e.caption && <p className="mt-1 text-[15px] text-muted-foreground">{e.caption}</p>}
    </article>
  );
}

function Badge({ event: e }: { event: Extract<FeedEvent, { kind: "achievement" }> }) {
  return (
    <article className="flex items-center gap-3">
      <UserAvatar user={e.user} size={40} />
      <div className="min-w-0 flex-1">
        <p className="leading-snug">
          <span className="font-semibold">{e.user.displayName}</span> <span className="text-muted-foreground">цол авлаа:</span>{" "}
          <span className="font-semibold">{e.achievement.name}</span>
        </p>
        <div className="text-[13px] text-muted-foreground">{formatTimeAgo(new Date(e.at))}</div>
      </div>
      <Medal size={26} className="flex-shrink-0 text-neon-gold" aria-hidden="true" />
    </article>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-8" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i}>
          <div className="mb-3 flex items-center gap-3">
            <div className="skeleton-shimmer h-10 w-10 rounded-full" />
            <div className="skeleton-shimmer h-4 w-36 rounded" />
          </div>
          <div className="skeleton-shimmer aspect-[4/3] rounded-2xl" />
        </div>
      ))}
    </div>
  );
}
