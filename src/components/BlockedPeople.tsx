"use client";

import { useState } from "react";
import { toast } from "sonner";
import { fetchJson, useBlocks } from "@/lib/swr";

/** People I blocked, with a way back. Hidden while the list is empty. */
export default function BlockedPeople() {
  const { blocked, mutate } = useBlocks();
  const [busy, setBusy] = useState<string | null>(null);
  if (blocked.length === 0) return null;

  async function unblock(userId: string) {
    setBusy(userId);
    try {
      await fetchJson("/api/blocks", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
      await mutate();
      toast.success("Блокоос гаргалаа");
    } catch {
      toast.error("Болсонгүй. Дахин оролдоно уу");
    } finally {
      setBusy(null);
    }
  }

  return (
    <details className="border-b border-border">
      <summary className="flex min-h-14 cursor-pointer items-center font-semibold">Блоклосон хүмүүс ({blocked.length})</summary>
      <ul className="pb-3">
        {blocked.map((p) => (
          <li key={p.id} className="flex min-h-12 items-center justify-between gap-3">
            <span className="min-w-0 truncate">{p.displayName} <span className="text-muted-foreground">@{p.username}</span></span>
            <button onClick={() => unblock(p.id)} disabled={busy === p.id} className="min-h-11 flex-shrink-0 font-semibold text-volt">Буцаах</button>
          </li>
        ))}
      </ul>
    </details>
  );
}
