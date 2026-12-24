"use client";

import { useState } from "react";
import { toast } from "sonner";
import TitleTag from "@/components/TitleTag";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import { SHOP_ITEMS } from "@/lib/shop-catalog";
import { fetchJson, useUser } from "@/lib/swr";

/** A title or a frame that the shop does not sell: how to earn it, and the button to put it on once it is theirs. */
export default function PrizeTile({ value, how, purchaseId, onChange }: { value: string; how: string; purchaseId?: string; onChange: () => unknown }) {
  const { user, mutate } = useUser();
  const [busy, setBusy] = useState(false);
  const item = SHOP_ITEMS.find((i) => i.value === value);
  if (!item) return null;
  const frame = item.itemType === "AVATAR_FRAME";
  const worn = (frame ? user?.equippedFrameValue : user?.equippedTitle) === value;
  const me = { displayName: user?.displayName ?? "?", avatarUrl: user?.avatarUrl ?? null };

  async function wear() {
    setBusy(true);
    try {
      await fetchJson(`/api/shop/equip-${frame ? "frame" : "title"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ purchaseId: worn ? null : purchaseId }) });
      await Promise.all([mutate(), onChange()]);
      buzz([20, 40, 30]);
      toast.success(worn ? "Тайллаа" : "Зүүлээ");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="game-card flex min-w-0 flex-col items-center px-2.5 pb-4 pt-5 text-center">
      <span className="flex h-[96px] max-w-full items-center">
        {frame ? <UserAvatar user={me} size={72} linkToProfile={false} frameValue={value} /> : <TitleTag title={value} size="lg" className="!px-2.5 !text-[13px] [&>span:last-child]:whitespace-normal" />}
      </span>
      <span className="mt-2 text-[15px] font-bold leading-tight">{frame ? `«${item.name}» хүрээ` : "Цол"}</span>
      <span className="mt-1 text-[13px] leading-snug text-muted-foreground">{how}</span>
      {purchaseId && (
        <span className="mt-auto w-full pt-3">
          <button onClick={wear} disabled={busy} className={`min-h-11 w-full !px-3 ${worn ? "btn-game-outline" : "btn-game"}`}>
            {worn ? "Тайлах" : "Зүүх"}
          </button>
        </span>
      )}
    </li>
  );
}
