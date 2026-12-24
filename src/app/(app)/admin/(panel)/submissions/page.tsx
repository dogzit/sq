"use client";

import { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import { Play } from "lucide-react";
import { DeleteButton, Empty } from "@/components/admin/ui";
import { SkeletonList } from "@/components/Skeleton";
import { formatTimeAgo } from "@/lib/utils";
import type { AdminSubmission } from "@/lib/admin/types";
import type { VetoStatus } from "@/generated/prisma/client";

type Filter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

const filters: { key: Filter; label: string }[] = [
  { key: "PENDING", label: "Хүлээж буй" },
  { key: "APPROVED", label: "Баталсан" },
  { key: "REJECTED", label: "Татгалзсан" },
  { key: "ALL", label: "Бүгд" },
];

const VERDICT: Record<VetoStatus, { label: string; color: string }> = {
  PENDING: { label: "Шийдээгүй", color: "text-neon-gold" },
  APPROVED: { label: "Баталсан", color: "text-volt" },
  REJECTED: { label: "Татгалзсан", color: "text-neon-red" },
};

export default function AdminSubmissionsPage() {
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [items, setItems] = useState<AdminSubmission[] | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setItems(null);
    const url = filter === "ALL" ? "/api/admin/submissions" : `/api/admin/submissions?status=${filter}`;
    const r = await fetch(url);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      toast.error(d.error || "Уншиж чадсангүй");
      setItems([]);
      return;
    }
    setItems(d.submissions || []);
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function setVerdict(id: string, vetoStatus: VetoStatus) {
    setActing(id);
    try {
      const r = await fetch("/api/admin/submissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, vetoStatus }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        toast.error(d.error || "Алдаа");
        return;
      }
      toast.success("Шинэчлэгдлээ");
      load();
    } finally {
      setActing(null);
    }
  }

  async function remove(id: string) {
    if (!(await askConfirm({ title: "Энэ зургийг устгах уу?", text: "Файл нь бүрмөсөн устаж, олгосон XP, coin буцаагдана.", yes: "Устгах", danger: true }))) return;
    setActing(id);
    try {
      const r = await fetch("/api/admin/submissions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!r.ok) {
        toast.error("Устгахад алдаа");
        return;
      }
      toast.success("Устгалаа");
      load();
    } finally {
      setActing(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div role="group" aria-label="Төлөв" className="grid grid-cols-4 gap-1 rounded-2xl bg-secondary p-1">
        {filters.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} className={`min-h-11 rounded-xl text-[13px] font-bold ${filter === f.key ? "bg-volt text-ink" : "text-muted-foreground"}`}>
            {f.label}
          </button>
        ))}
      </div>

      {!items ? (
        <div className="mt-5"><SkeletonList count={4} /></div>
      ) : items.length === 0 ? (
        <Empty>{filter === "PENDING" ? "Бүгд шийдэгдсэн." : "Зураг алга."}</Empty>
      ) : (
        <ul>
          {items.map((s) => (
            <li key={s.id} className="border-b border-border py-5 last:border-0">
              <div className="flex gap-3.5">
                <a href={s.mediaUrl} target="_blank" rel="noopener noreferrer" aria-label={`${s.quest.title}: томоор харах`} className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-2xl bg-secondary">
                  {s.mediaType === "IMAGE" ? (
                    <Image src={s.mediaUrl} alt="" fill sizes="96px" className="object-cover" unoptimized />
                  ) : (
                    <span className="flex h-full items-center justify-center"><Play size={30} aria-hidden="true" /></span>
                  )}
                </a>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold leading-snug">{s.quest.title}</h2>
                  <p className="text-sm text-muted-foreground">{s.user.displayName}, {formatTimeAgo(new Date(s.createdAt))}</p>
                  <p className={`mt-1 text-sm font-semibold ${VERDICT[s.vetoStatus].color}`}>{VERDICT[s.vetoStatus].label}{s.xpAwarded > 0 && `, +${s.xpAwarded} XP`}</p>
                  <p className="text-sm text-muted-foreground tnum">{s.approveCount} зөвшөөрсөн, {s.rejectCount} татгалзсан</p>
                </div>
              </div>
              {s.caption && <p className="mt-3">{s.caption}</p>}
              <div className="mt-4 flex gap-2">
                <button disabled={acting === s.id || s.vetoStatus === "APPROVED"} onClick={() => setVerdict(s.id, "APPROVED")} className="btn-game flex-1">Батлах</button>
                <button disabled={acting === s.id || s.vetoStatus === "REJECTED"} onClick={() => setVerdict(s.id, "REJECTED")} className="btn-game-outline flex-1">Татгалзах</button>
                <DeleteButton onClick={() => remove(s.id)} name={s.quest.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
