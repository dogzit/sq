"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import { Skull, Sparkles } from "lucide-react";
import type { AdminEffect } from "@/lib/admin/types";
import { SkeletonList } from "@/components/Skeleton";
import { Empty, Row } from "@/components/admin/ui";

function timeLeft(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "дууссан";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins} мин`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} цаг`;
  return `${Math.floor(hrs / 24)} өдөр`;
}

export default function AdminEffectsPage() {
  const [items, setItems] = useState<AdminEffect[] | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/effects");
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      toast.error(d.error || "Уншиж чадсангүй");
      setItems([]);
      return;
    }
    setItems(d.effects || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function revoke(id: string) {
    if (!(await askConfirm({ title: "Энэ ид шидийг зогсоох уу?", yes: "Зогсоох", danger: true }))) return;
    setActing(id);
    try {
      const r = await fetch("/api/admin/effects", {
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

  if (!items) return <SkeletonList count={4} />;
  if (items.length === 0) return <Empty>Одоо үйлчилж буй ивээл, хараал алга.</Empty>;

  return (
    <ul className="mx-auto max-w-2xl">
      {items.map((e) => {
        const isBuff = e.effectType === "BUFF";
        return (
          <Row
            key={e.id}
            lead={isBuff ? <Sparkles size={22} className="text-volt" aria-hidden="true" /> : <Skull size={22} className="text-neon-pink" aria-hidden="true" />}
            title={`${e.caster.displayName}, ${e.target.displayName}-д`}
            detail={`${isBuff ? "Ивээл" : "Хараал"}, XP ×${e.multiplier}`}
            meta={<span>{timeLeft(e.expiresAt)} үлдсэн</span>}
          >
            <button disabled={acting === e.id} onClick={() => revoke(e.id)} className="btn-game-outline">Зогсоох</button>
          </Row>
        );
      })}
    </ul>
  );
}
