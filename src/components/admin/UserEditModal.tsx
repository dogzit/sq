"use client";

import { useState } from "react";
import { Gift } from "lucide-react";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import type { AdminUser, UserUpdatePayload } from "@/lib/admin/types";
import { fieldInput } from "@/lib/admin/styles";
import { calculateLevel } from "@/lib/utils";
import Sheet from "@/components/Sheet";
import { Field } from "./ui";

export default function UserEditModal({ user, onClose, onSave, onGrantPlus }: {
  user: AdminUser;
  onClose: () => void;
  onSave: (id: string, updates: UserUpdatePayload) => void;
  onGrantPlus: (id: string) => void;
}) {
  const [xp, setXp] = useState(String(user.xp));
  const [coins, setCoins] = useState(String(user.coins ?? 0));
  const [streak, setStreak] = useState(String(user.streak));

  return (
    <Sheet open onClose={onClose} title={`${user.displayName} засах`}>
      <p className="mb-4 truncate text-muted-foreground">@{user.username}, {user.email}</p>
      <div className="grid grid-cols-3 gap-3">
        <Field label="XP" hint={`${calculateLevel(Number(xp) || 0)}-р түвшин`}><input type="number" inputMode="numeric" value={xp} onChange={(e) => setXp(e.target.value)} className={fieldInput} /></Field>
        <Field label="Coin"><input type="number" inputMode="numeric" value={coins} onChange={(e) => setCoins(e.target.value)} className={fieldInput} /></Field>
        <Field label="Streak"><input type="number" inputMode="numeric" value={streak} onChange={(e) => setStreak(e.target.value)} className={fieldInput} /></Field>
      </div>
      <button onClick={() => onSave(user.id, { xp: Number(xp), coins: Number(coins), streak: Number(streak) })} className="btn-game mt-5 w-full">Хадгалах</button>
      <button onClick={() => onGrantPlus(user.id)} className="btn-game-outline mt-3 inline-flex w-full items-center justify-center gap-2"><Gift size={18} aria-hidden="true" /> Plus 30 хоног бэлэглэх</button>
      {user.plusUntil && <p className="mt-2 text-center text-sm text-muted-foreground tnum">Plus: {mongoliaDateKey(new Date(user.plusUntil))} хүртэл</p>}
    </Sheet>
  );
}
