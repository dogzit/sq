"use client";

import { useState } from "react";
import type { AdminAchievement, AchievementPayload } from "@/lib/admin/types";
import type { ItemRarity } from "@/generated/prisma/client";
import { fieldInput } from "@/lib/admin/styles";
import Sheet from "@/components/Sheet";
import { Field } from "./ui";

export const RARITY_MN: Record<ItemRarity, string> = { COMMON: "Энгийн", RARE: "Ховор", EPIC: "Гайхалтай", LEGENDARY: "Домог" };

export default function AchievementModal({ achievement, onClose, onSave }: {
  achievement: AdminAchievement | null;
  onClose: () => void;
  onSave: (payload: AchievementPayload) => void;
}) {
  const [key, setKey] = useState(achievement?.key || "");
  const [name, setName] = useState(achievement?.name || "");
  const [description, setDescription] = useState(achievement?.description || "");
  const [iconEmoji, setIconEmoji] = useState(achievement?.iconEmoji || "🏆");
  const [xpReward, setXpReward] = useState(String(achievement?.xpReward ?? 50));
  const [coinReward, setCoinReward] = useState(String(achievement?.coinReward ?? 10));
  const [rarity, setRarity] = useState<ItemRarity>(achievement?.rarity || "COMMON");

  return (
    <Sheet open onClose={onClose} title={achievement ? `${achievement.name} засах` : "Шинэ шагнал"}>
      <div className="space-y-4">
        <div className="grid grid-cols-[5rem_1fr] gap-3">
          <Field label="Зураг"><input type="text" value={iconEmoji} onChange={(e) => setIconEmoji(e.target.value)} className={`${fieldInput} text-center`} /></Field>
          <Field label="Нэр"><input type="text" value={name} onChange={(e) => setName(e.target.value)} className={fieldInput} /></Field>
        </div>
        <Field label="Юу хийж авах вэ?"><input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className={fieldInput} /></Field>
        <Field label="Код" hint="Нэг тавьсны дараа өөрчлөгдөхгүй.">
          <input type="text" value={key} onChange={(e) => setKey(e.target.value)} disabled={!!achievement} placeholder="first_quest" className={`${fieldInput} disabled:opacity-60`} />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="XP"><input type="number" inputMode="numeric" value={xpReward} onChange={(e) => setXpReward(e.target.value)} className={fieldInput} /></Field>
          <Field label="Coin"><input type="number" inputMode="numeric" value={coinReward} onChange={(e) => setCoinReward(e.target.value)} className={fieldInput} /></Field>
          <Field label="Зэрэг">
            <select value={rarity} onChange={(e) => setRarity(e.target.value as ItemRarity)} className={`${fieldInput} px-2`}>
              {Object.entries(RARITY_MN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <button
        onClick={() => onSave({ ...(achievement?.id ? { id: achievement.id } : {}), key, name, description, iconEmoji, xpReward: Number(xpReward), coinReward: Number(coinReward), rarity })}
        disabled={!key.trim() || !name.trim() || !description.trim()}
        className="btn-game mt-5 w-full"
      >
        {achievement ? "Хадгалах" : "Үүсгэх"}
      </button>
    </Sheet>
  );
}
