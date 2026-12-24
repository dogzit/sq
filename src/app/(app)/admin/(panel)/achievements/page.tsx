"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import AchievementModal, { RARITY_MN } from "@/components/admin/AchievementModal";
import { AddButton, DeleteButton, EditButton, Empty, Row } from "@/components/admin/ui";
import { SkeletonList } from "@/components/Skeleton";
import type { AdminAchievement, AchievementPayload } from "@/lib/admin/types";

export default function AdminAchievementsPage() {
  const [items, setItems] = useState<AdminAchievement[] | null>(null);
  const [editing, setEditing] = useState<AdminAchievement | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/achievements");
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      toast.error(d.error || "Уншиж чадсангүй");
      setItems([]);
      return;
    }
    setItems(d.achievements || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(payload: AchievementPayload) {
    const method = payload.id ? "PUT" : "POST";
    const r = await fetch("/api/admin/achievements", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      toast.error(d.error || "Хадгалахад алдаа");
      return;
    }
    toast.success(payload.id ? "Шинэчлэгдлээ" : "Үүсгэлээ");
    setEditing(null);
    setCreating(false);
    load();
  }

  async function remove(id: string, name: string) {
    if (!(await askConfirm({ title: `${name} устгах уу?`, yes: "Устгах", danger: true }))) return;
    const r = await fetch("/api/admin/achievements", {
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
  }

  return (
    <>
      {(editing || creating) && (
        <AchievementModal
          achievement={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSave={save}
        />
      )}

      <div className="mx-auto max-w-2xl">
        <AddButton onClick={() => setCreating(true)}>Шинэ шагнал</AddButton>
        {!items ? (
          <div className="mt-4"><SkeletonList count={5} /></div>
        ) : items.length === 0 ? (
          <Empty>Шагнал алга.</Empty>
        ) : (
          <ul className="mt-3">
            {items.map((a) => (
              <Row
                key={a.id}
                lead={<span className="w-10 flex-shrink-0 text-center text-2xl" aria-hidden="true">{a.iconEmoji}</span>}
                title={a.name}
                detail={a.description}
                meta={<><span>{RARITY_MN[a.rarity]}</span><span className="text-volt">{a.xpReward} XP</span><span className="text-neon-gold">{a.coinReward} coin</span><span>{a._count.unlocks} хүн авсан</span></>}
              >
                <EditButton onClick={() => setEditing(a)} name={a.name} />
                <DeleteButton onClick={() => remove(a.id, a.name)} name={a.name} />
              </Row>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
