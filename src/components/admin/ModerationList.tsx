"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import Sheet from "@/components/Sheet";
import { SkeletonList } from "@/components/Skeleton";
import { Empty, Field } from "./ui";
import { fieldInput } from "@/lib/admin/styles";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { formatTimeAgo } from "@/lib/utils";

type Status = "PENDING" | "APPROVED" | "REJECTED";
const TABS: { key: Status; label: string }[] = [
  { key: "PENDING", label: "Хүлээж буй" },
  { key: "APPROVED", label: "Баталсан" },
  { key: "REJECTED", label: "Татгалзсан" },
];

export interface ModerationItem {
  id: string;
  xpReward: number;
  coinReward: number;
  status: Status;
  rejectReason: string | null;
  createdAt: string;
  creator: { username: string; displayName: string; avatarUrl: string | null };
}

/** The queue for things people wrote: approve, or reject with a reason they will see. */
export default function ModerationList<T extends ModerationItem>({ url, listKey, rejectExample, children }: {
  url: string;
  listKey: string;
  rejectExample: string;
  children: (item: T) => React.ReactNode;
}) {
  const { reload } = useAdmin();
  const [tab, setTab] = useState<Status>("PENDING");
  const [items, setItems] = useState<T[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<T | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setItems(null);
    const r = await fetch(`${url}?status=${tab}`).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) {
      toast.error(d?.error ?? "Уншиж чадсангүй");
      setItems([]);
      return;
    }
    setItems(d[listKey] ?? []);
    setCounts(Object.fromEntries((d.counts ?? []).map((c: { status: string; _count: number }) => [c.status, c._count])));
  }, [url, tab, listKey]);

  useEffect(() => { load(); }, [load]);

  async function decide(item: T, body: { action: "APPROVE" } | { action: "REJECT"; rejectReason: string }) {
    setBusy(item.id);
    try {
      const res = await fetch(`${url}/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(d.error ?? "Болсонгүй. Дахин оролдоно уу");
      toast.success(body.action === "APPROVE" ? "Баталлаа" : "Татгалзлаа");
      setItems((all) => all?.filter((x) => x.id !== item.id) ?? null);
      const to = body.action === "APPROVE" ? "APPROVED" : "REJECTED";
      setCounts((c) => ({ ...c, PENDING: Math.max(0, (c.PENDING ?? 1) - 1), [to]: (c[to] ?? 0) + 1 }));
      setRejecting(null);
      reload();
    } catch {
      toast.error("Сүлжээ алга. Дахин оролдоно уу");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div role="group" aria-label="Төлөв" className="flex gap-1 rounded-2xl bg-secondary p-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} aria-pressed={tab === t.key} className={`min-h-11 flex-1 rounded-xl text-sm font-bold ${tab === t.key ? "bg-volt text-ink" : "text-muted-foreground"}`}>
            {t.label} {counts[t.key] ? <span className="font-medium tnum">{counts[t.key]}</span> : null}
          </button>
        ))}
      </div>

      {!items ? (
        <div className="mt-5"><SkeletonList count={3} /></div>
      ) : items.length === 0 ? (
        <Empty>{tab === "PENDING" ? "Бүгд шийдэгдсэн." : "Энд юу ч алга."}</Empty>
      ) : (
        <ul>
          {items.map((it) => (
            <li key={it.id} className="border-b border-border py-5 last:border-0">
              <div className="mb-3 flex items-center gap-2.5 text-sm text-muted-foreground">
                <UserAvatar user={it.creator} size={30} />
                <span className="font-semibold text-foreground">{it.creator.displayName}</span> {formatTimeAgo(new Date(it.createdAt))}
              </div>
              {children(it)}
              <p className="mt-3 text-sm font-semibold tnum"><span className="text-volt">{it.xpReward} XP</span> <span className="ml-2 text-neon-gold">{it.coinReward} coin</span></p>
              {it.status === "REJECTED" && it.rejectReason && <p className="mt-2 text-sm text-neon-red">{it.rejectReason}</p>}
              {it.status === "PENDING" && (
                <div className="mt-4 flex gap-2">
                  <button onClick={() => { setRejecting(it); setReason(""); }} disabled={busy === it.id} className="btn-game-outline inline-flex flex-1 items-center justify-center gap-2"><X size={18} aria-hidden="true" /> Татгалзах</button>
                  <button onClick={() => decide(it, { action: "APPROVE" })} disabled={busy === it.id} className="btn-game inline-flex flex-1 items-center justify-center gap-2"><Check size={18} strokeWidth={2.8} aria-hidden="true" /> Батлах</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!rejecting} onClose={() => setRejecting(null)} title="Яагаад татгалзав?">
        <Field label="Шалтгаан" hint="Бичсэн хүнд яг энэ үгээр очно.">
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder={rejectExample} className={`${fieldInput} resize-none`} />
        </Field>
        <button onClick={() => rejecting && decide(rejecting, { action: "REJECT", rejectReason: reason.trim() })} disabled={!reason.trim() || busy === rejecting?.id} className="btn-game btn-pink mt-4 w-full">Татгалзах</button>
      </Sheet>
    </div>
  );
}
