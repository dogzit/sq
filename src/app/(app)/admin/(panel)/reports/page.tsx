"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import { Empty } from "@/components/admin/ui";
import { SkeletonList } from "@/components/Skeleton";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { formatTimeAgo } from "@/lib/utils";

interface Person { id: string; username: string; displayName: string; avatarUrl: string | null }
interface Report {
  id: string;
  kind: "USER" | "MESSAGE" | "COMMENT" | "SUBMISSION";
  reason: string;
  note: string | null;
  snapshot: string | null;
  status: "OPEN" | "ACTED" | "DISMISSED";
  createdAt: string;
  reporter: Person | null;
  target: Person & { suspendedAt: string | null; isAdmin: boolean; _count: { receivedReports: number } };
}

const KIND = { USER: "Хүн", MESSAGE: "Чат", COMMENT: "Сэтгэгдэл", SUBMISSION: "Зураг" };
const REASON: Record<string, string> = {
  BULLYING: "Дарамт, доромжлол",
  SEXUAL: "Бэлгийн агуулга",
  DANGER: "Аюултай",
  HATE: "Ялгаварлал",
  SPAM: "Спам, залилан",
  OTHER: "Өөр",
};
const DONE_TEXT = { DISMISS: "Хаалаа", REMOVE: "Устгалаа", SUSPEND: "Бүртгэлийг хаалаа", RESTORE: "Бүртгэлийг нээлээ" };
type Action = keyof typeof DONE_TEXT;

/** Words with links, so a reported photo opens with one tap. It is not shown inline on purpose. */
function Snapshot({ text }: { text: string }) {
  return (
    <blockquote className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary px-4 py-3 [overflow-wrap:anywhere]">
      {text.split("\n").map((line, i) =>
        line.startsWith("https://") ? <a key={i} href={line} target="_blank" rel="noopener noreferrer" className="block font-semibold text-volt underline underline-offset-4">Зургийг нээх</a> : <span key={i} className="block">{line}</span>,
      )}
    </blockquote>
  );
}

export default function AdminReportsPage() {
  const { reload } = useAdmin();
  const [tab, setTab] = useState<"OPEN" | "DONE">("OPEN");
  const [items, setItems] = useState<Report[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setItems(null);
    const r = await fetch(`/api/admin/reports?status=${tab}`).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) toast.error(d?.error ?? "Уншиж чадсангүй");
    setItems(d?.reports ?? []);
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  async function act(report: Report, action: Action) {
    if (action === "SUSPEND" && !(await askConfirm({ title: `${report.target.displayName} нэртэй бүртгэлийг хаах уу?`, text: "Дараа нь буцааж нээж болно.", yes: "Хаах", danger: true }))) return;
    if (action === "REMOVE" && !(await askConfirm({ title: "Бүрмөсөн устгах уу?", yes: "Устгах", danger: true }))) return;
    setBusy(report.id);
    try {
      const r = await fetch("/api/admin/reports", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: report.id, action }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return void toast.error(d.error ?? "Болсонгүй");
      toast.success(DONE_TEXT[action]);
      load();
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
        {([["OPEN", "Шийдээгүй"], ["DONE", "Шийдсэн"]] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key} className={`min-h-11 flex-1 rounded-xl text-sm font-bold ${tab === key ? "bg-volt text-ink" : "text-muted-foreground"}`}>{label}</button>
        ))}
      </div>

      {!items ? (
        <div className="mt-5"><SkeletonList count={3} /></div>
      ) : items.length === 0 ? (
        <Empty>{tab === "OPEN" ? "Гомдол алга." : "Энд юу ч алга."}</Empty>
      ) : (
        <ul>
          {items.map((r) => (
            <li key={r.id} className="border-b border-border py-5 last:border-0">
              <h2 className="font-semibold leading-snug">
                {KIND[r.kind]}: {REASON[r.reason] ?? r.reason}
                {r.status !== "OPEN" && <span className="ml-2 font-normal text-muted-foreground">{r.status === "ACTED" ? "арга хэмжээ авсан" : "зөрчилгүй"}</span>}
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                <Link href={`/users/${r.target.username}`} className="font-semibold text-foreground underline underline-offset-4">{r.target.displayName}</Link>
                {" "}({r.target._count.receivedReports} гомдол{r.target.suspendedAt ? ", бүртгэл хаалттай" : ""}). Мэдэгдсэн: {r.reporter?.displayName ?? "устсан бүртгэл"}, {formatTimeAgo(new Date(r.createdAt))}
              </p>
              {r.snapshot && <Snapshot text={r.snapshot} />}
              {r.note && <p className="mt-3">«{r.note}»</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {r.status === "OPEN" && (
                  <>
                    <button onClick={() => act(r, "DISMISS")} disabled={busy === r.id} className="btn-game-outline flex-1">Зөрчилгүй</button>
                    {r.kind !== "USER" && <button onClick={() => act(r, "REMOVE")} disabled={busy === r.id} className="btn-game flex-1">Устгах</button>}
                  </>
                )}
                {r.target.suspendedAt ? (
                  <button onClick={() => act(r, "RESTORE")} disabled={busy === r.id} className="btn-game-outline flex-1">Бүртгэл нээх</button>
                ) : (
                  r.status === "OPEN" && !r.target.isAdmin && <button onClick={() => act(r, "SUSPEND")} disabled={busy === r.id} className="btn-game btn-pink flex-1">Бүртгэл хаах</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
