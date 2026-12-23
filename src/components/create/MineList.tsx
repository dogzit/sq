"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, CircleCheck, CircleX, Coins, Hourglass, Plus, Zap } from "lucide-react";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import { fetchJson } from "@/lib/swr";

export interface MineItem {
  id: string;
  title: string;
  detail?: string;
  xpReward: number;
  coinReward: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectReason: string | null;
  link?: { href: string; label: string };
  extra?: string;
}

const STATUS = {
  PENDING: { label: "Админ шалгаж байна", icon: Hourglass, color: "text-neon-gold" },
  APPROVED: { label: "Батлагдсан", icon: CircleCheck, color: "text-volt" },
  REJECTED: { label: "Татгалзсан", icon: CircleX, color: "text-neon-red" },
};

/** What I wrote myself (quests or trivia) and what the admin said about it. */
export default function MineList({ title, url, createHref, emptyTitle, emptyText, emptyAction, toItems }: {
  title: string;
  url: string;
  createHref: string;
  emptyTitle: string;
  emptyText: string;
  emptyAction: string;
  toItems: (data: any) => MineItem[];
}) {
  const [items, setItems] = useState<MineItem[] | null>(null);

  useEffect(() => {
    fetchJson(url)
      .then((d) => setItems(toItems(d)))
      .catch(() => {
        toast.error("Уншиж чадсангүй. Дахин оролдоно уу");
        setItems([]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return (
    <>
      <TopBar
        showBack
        title={title}
        rightAction={
          <Link href={createHref} aria-label={emptyAction} className="press flex h-11 w-11 items-center justify-center rounded-xl bg-volt text-ink">
            <Plus size={22} strokeWidth={2.8} aria-hidden="true" />
          </Link>
        }
      />
      <div className="mx-auto max-w-xl px-4 py-5">
        {!items ? (
          <SkeletonList count={3} />
        ) : items.length === 0 ? (
          <div className="py-14 text-center">
            <h2 className="font-display text-2xl font-extrabold leading-tight">{emptyTitle}</h2>
            <p className="mx-auto mt-2 max-w-xs text-muted-foreground">{emptyText}</p>
            <Link href={createHref} className="btn-game mt-6">{emptyAction}</Link>
          </div>
        ) : (
          <ul>
            {items.map((item) => {
              const { label, icon: Icon, color } = STATUS[item.status];
              return (
                <li key={item.id} className="border-b border-border py-4 first:pt-0 last:border-0">
                  <p className={`flex items-center gap-1.5 text-sm font-semibold ${color}`}><Icon size={16} aria-hidden="true" /> {label}</p>
                  <h2 className="mt-1 text-lg font-bold leading-snug">{item.title}</h2>
                  {item.detail && <p className="mt-0.5 line-clamp-2 text-muted-foreground">{item.detail}</p>}
                  <p className="mt-2 flex flex-wrap items-center gap-4 text-sm font-semibold tnum">
                    <span className="inline-flex items-center gap-1"><Zap size={15} fill="currentColor" className="text-volt" aria-hidden="true" /> {item.xpReward}</span>
                    <span className="inline-flex items-center gap-1"><Coins size={15} className="text-neon-gold" aria-hidden="true" /> {item.coinReward}</span>
                    {item.extra && <span className="font-medium text-muted-foreground">{item.extra}</span>}
                  </p>
                  {item.status === "REJECTED" && item.rejectReason && <p className="mt-2 leading-relaxed"><span className="font-semibold">Шалтгаан:</span> {item.rejectReason}</p>}
                  {item.link && (
                    <Link href={item.link.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-volt">
                      {item.link.label} <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
