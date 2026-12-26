"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import PeopleToMeet from "@/components/People";
import TopBar from "@/components/TopBar";
import Sheet from "@/components/Sheet";
import { SkeletonList } from "@/components/Skeleton";
import { useNotifications } from "@/lib/swr";
import { formatTimeAgo } from "@/lib/utils";
import { notificationHref } from "@/lib/notification-links";
import PushToggle from "@/components/PushToggle";
import { toast } from "sonner";
import {
  Bell, Check, CheckCheck, CircleCheck, CircleX, Gift, Handshake, Heart, House, Lightbulb, ListChecks, Megaphone, MessageCircle, PartyPopper, School, ScrollText, Skull, Sparkles, Swords, Tent, Trash2, Trophy, Users, Vote, X, Zap,
  type LucideIcon,
} from "lucide-react";

const LOOK: [RegExp, LucideIcon, string][] = [
  [/^event_/, PartyPopper, "text-neon-green"],
  [/^class_/, School, "text-neon-gold"],
  [/^family_/, House, "text-neon-gold"],
  [/^contest_/, Swords, "text-neon-gold"],
  [/^city_/, Lightbulb, "text-neon-gold"],
  [/^invite_/, Handshake, "text-neon-pink"],
  [/^season_/, ScrollText, "text-neon-gold"],
  [/^pair_/, Heart, "text-neon-pink"],
  [/^secret_/, Gift, "text-neon-gold"],
  [/^boss_defeated|^achievement/, Trophy, "text-neon-gold"],
  [/approved|vote_approve|_APPROVED/, CircleCheck, "text-volt"],
  [/rejected|removed|vote_reject|_REJECTED|declined|kicked/, CircleX, "text-neon-red"],
  [/vote_needed|_PENDING/, Vote, "text-neon-blue"],
  [/^game_/, Swords, "text-neon-pink"],
  [/^friend_|lobby_invite|lobby_owner/, Users, "text-neon-blue"],
  [/^chat_|comment/, MessageCircle, "text-neon-violet"],
  [/debuff/, Skull, "text-neon-red"],
  [/buff/, Sparkles, "text-neon-gold"],
  [/quest/i, Zap, "text-volt"],
  [/SAFE_MODE/, Tent, "text-neon-green"],
  [/BROADCAST/, Megaphone, "text-neon-gold"],
];
const lookOf = (type: string) => LOOK.find(([re]) => re.test(type)) ?? [/./, Bell, "text-muted-foreground"];

type Notif = {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  metadata: Record<string, unknown> | null;
};

function dayBucket(d: Date): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  const week = new Date(today);
  week.setDate(week.getDate() - 7);
  const t = new Date(d);
  t.setHours(0, 0, 0, 0);
  if (t.getTime() === today.getTime()) return "Өнөөдөр";
  if (t.getTime() === y.getTime()) return "Өчигдөр";
  if (t > week) return "Энэ долоо хоног";
  return "Хуучин";
}

export default function NotificationsPage() {
  const { notifications, isLoading, mutate, unreadCount } = useNotifications();
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<
    | null
    | { kind: "single"; id: string; title: string }
    | { kind: "bulk"; count: number }
  >(null);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelected(new Set());
  }

  const filtered: Notif[] = useMemo(() => {
    if (filter === "unread") return notifications.filter((n: Notif) => !n.read);
    return notifications;
  }, [notifications, filter]);

  const groups = useMemo(() => {
    const out: { label: string; items: Notif[] }[] = [];
    for (const n of filtered) {
      const label = dayBucket(new Date(n.createdAt));
      const last = out[out.length - 1];
      if (last && last.label === label) last.items.push(n);
      else out.push({ label, items: [n] });
    }
    return out;
  }, [filtered]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ readAll: true }),
    });
    mutate();
  }

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
    mutate();
  }

  async function doDeleteOne(id: string) {
    mutate(
      (curr: any) => ({
        ...curr,
        notifications: (curr?.notifications ?? []).filter((n: Notif) => n.id !== id),
      }),
      { revalidate: false },
    );
    const res = await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
    if (!res.ok) toast.error("Устгаж чадсангүй");
    else toast.success("Устгалаа");
    mutate();
  }

  async function doDeleteSelected() {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    mutate(
      (curr: any) => ({
        ...curr,
        notifications: (curr?.notifications ?? []).filter(
          (n: Notif) => !selected.has(n.id),
        ),
      }),
      { revalidate: false },
    );
    const res = await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationIds: ids }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.success(`${data.deleted ?? ids.length} мэдэгдэл устлаа`);
      exitSelectMode();
    } else {
      toast.error("Устгаж чадсангүй");
    }
    mutate();
  }

  function handleClick(notif: { id: string; read: boolean; type: string; metadata: Record<string, unknown> | null }) {
    if (selectMode) {
      toggleSelect(notif.id);
      return;
    }
    if (!notif.read) markRead(notif.id);
    const href = notificationHref(notif.type, notif.metadata);
    if (href) router.push(href);
  }

  const ICON_BTN = "press flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground";

  return (
    <>
      <TopBar
        showBack
        title={selectMode ? `${selected.size} сонгосон` : "Мэдэгдэл"}
        rightAction={
          notifications.length === 0 ? null : selectMode ? (
            <button onClick={exitSelectMode} aria-label="Болих" className={ICON_BTN}><X size={21} aria-hidden="true" /></button>
          ) : (
            <>
              <button onClick={markAllRead} disabled={unreadCount === 0} aria-label="Бүгдийг уншсан болгох" className={`${ICON_BTN} disabled:opacity-40`}><CheckCheck size={21} aria-hidden="true" /></button>
              <button onClick={() => setSelectMode(true)} aria-label="Сонгож устгах" className={ICON_BTN}><ListChecks size={21} aria-hidden="true" /></button>
            </>
          )
        }
      />

      <div className={`mx-auto max-w-xl px-4 py-4 lg:max-w-none lg:px-8 ${selectMode ? "pb-24 lg:pb-6" : ""}`}>
        <PushToggle />

        {notifications.length > 0 && (
          <div className="mt-3 flex gap-2" role="group" aria-label="Шүүлтүүр">
            {([["all", "Бүгд"], ["unread", `Уншаагүй ${unreadCount}`]] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                aria-pressed={filter === id}
                className={`press min-h-11 rounded-xl px-4 text-sm font-semibold ${filter === id ? "bg-volt text-ink" : "bg-secondary text-secondary-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="mt-4"><SkeletonList count={5} /></div>
        ) : filtered.length === 0 ? (
          <>
            <div className="py-14 text-center">
              <Bell size={42} strokeWidth={1.6} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-muted-foreground">{filter === "unread" ? "Бүгдийг уншчихсан байна." : "Одоохондоо нам гүм. Найзаа дуудвал эндээс дуу гарна."}</p>
            </div>
            {filter === "all" && <PeopleToMeet />}
          </>
        ) : (
          groups.map((group) => (
            <section key={group.label} className="mt-7">
              <h2 className="mb-1 font-bold text-muted-foreground">{group.label}</h2>
              <ul>
                {group.items.map((notif) => {
                  const isSelected = selected.has(notif.id);
                  const [, Icon, color] = lookOf(notif.type);
                  return (
                    <li key={notif.id} className={`flex items-stretch border-b border-border last:border-0 ${isSelected ? "-mx-3 rounded-xl bg-secondary px-3" : ""}`}>
                      <button onClick={() => handleClick(notif)} aria-pressed={selectMode ? isSelected : undefined} className="flex min-w-0 flex-1 items-start gap-3.5 py-3.5 text-left">
                        {selectMode ? (
                          <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border-2 ${isSelected ? "border-volt bg-volt text-ink" : "border-border"}`}>
                            {isSelected && <Check size={20} strokeWidth={3.2} aria-hidden="true" />}
                          </span>
                        ) : (
                          <span className={`relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-secondary ${color}`}>
                            <Icon size={21} aria-hidden="true" />
                            {!notif.read && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-neon-pink ring-2 ring-background"><span className="sr-only">Уншаагүй</span></span>}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className={`block leading-snug ${notif.read ? "font-medium" : "font-bold"}`}>{notif.title}</span>
                          <span className="mt-0.5 block text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]">{notif.body}</span>
                          <span className="mt-1 block text-[13px] text-muted-foreground">{formatTimeAgo(new Date(notif.createdAt))}</span>
                        </span>
                      </button>
                      {!selectMode && (
                        <button onClick={() => setConfirmDelete({ kind: "single", id: notif.id, title: notif.title })} aria-label={`Устгах: ${notif.title}`} className="flex w-11 flex-shrink-0 items-center justify-center text-muted-foreground hover:text-neon-red">
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>

      {/* Action bar: sits above the bottom navigation while in select mode */}
      {selectMode && (
        <div className="fixed inset-x-0 bottom-[calc(3.55rem+env(safe-area-inset-bottom))] z-[60] border-t border-border bg-card px-4 py-3 lg:sticky lg:inset-x-auto lg:bottom-6 lg:mx-8 lg:rounded-2xl lg:border">
          <div className="mx-auto flex max-w-xl gap-3 lg:max-w-none">
            <button onClick={() => setSelected(selected.size === filtered.length ? new Set() : new Set(filtered.map((n) => n.id)))} className="btn-game-outline flex-1">
              {selected.size === filtered.length ? "Болиулах" : "Бүгдийг сонгох"}
            </button>
            <button onClick={() => setConfirmDelete({ kind: "bulk", count: selected.size })} disabled={selected.size === 0} className="btn-game btn-pink flex-1">
              Устгах
            </button>
          </div>
        </div>
      )}

      <Sheet open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title={confirmDelete?.kind === "bulk" ? `${confirmDelete.count} мэдэгдлийг устгах уу?` : "Мэдэгдлийг устгах уу?"}>
        <p className="text-muted-foreground">{confirmDelete?.kind === "single" ? confirmDelete.title : "Сонгосон мэдэгдлүүд бүрмөсөн арилна."}</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setConfirmDelete(null)} className="btn-game-outline flex-1">Үлдээх</button>
          <button
            onClick={() => {
              const target = confirmDelete;
              setConfirmDelete(null);
              if (target?.kind === "single") doDeleteOne(target.id);
              else if (target) doDeleteSelected();
            }}
            className="btn-game btn-pink flex-1"
          >
            Устгах
          </button>
        </div>
      </Sheet>
    </>
  );
}
