"use client";

import { useState } from "react";
import type { AdminLobby, QuestCreatePayload } from "@/lib/admin/types";
import type { CharacterClass, QuestDifficulty, QuestType } from "@/generated/prisma/client";
import { DIFFICULTY_MN, PILLARS, PILLAR_INFO, type Pillar } from "@/lib/pillars";
import { fieldInput, fieldInputSm } from "@/lib/admin/styles";
import Sheet from "@/components/Sheet";
import { Field } from "./ui";

export default function QuestCreateModal({ lobbies, onClose, onSave }: {
  lobbies: AdminLobby[];
  onClose: () => void;
  onSave: (quest: QuestCreatePayload) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [xpReward, setXpReward] = useState("50");
  const [coinReward, setCoinReward] = useState("10");
  const [difficulty, setDifficulty] = useState<QuestDifficulty>("MEDIUM");
  const [questType, setQuestType] = useState<QuestType>("DAILY");
  const [pillar, setPillar] = useState<Pillar>("MOVE");
  const [minutes, setMinutes] = useState("20");
  const [lobbyId, setLobbyId] = useState(lobbies[0]?.id ?? "");
  const [bonusClass, setBonusClass] = useState<CharacterClass | "NONE">("NONE");
  const [expiresInHours, setExpiresInHours] = useState("24");

  return (
    <Sheet open onClose={onClose} title="Шинэ quest">
      <div className="space-y-4">
        <Field label="Нэр"><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={fieldInput} /></Field>
        <Field label="Юу хийх вэ?" hint="Ямар зургаар батлахыг нь заавал бич.">
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} className={`${fieldInput} resize-none`} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Төрөл">
            <select value={pillar} onChange={(e) => setPillar(e.target.value as Pillar)} className={fieldInput}>
              {PILLARS.map((p) => <option key={p} value={p}>{PILLAR_INFO[p].mn}</option>)}
            </select>
          </Field>
          <Field label="Хүндрэл">
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as QuestDifficulty)} className={fieldInput}>
              {Object.entries(DIFFICULTY_MN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="XP"><input type="number" inputMode="numeric" value={xpReward} onChange={(e) => setXpReward(e.target.value)} className={fieldInputSm} /></Field>
          <Field label="Coin"><input type="number" inputMode="numeric" value={coinReward} onChange={(e) => setCoinReward(e.target.value)} className={fieldInputSm} /></Field>
          <Field label="Хийх минут"><input type="number" inputMode="numeric" min={5} max={180} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={fieldInputSm} /></Field>
          <Field label="Дуусах цаг"><input type="number" inputMode="numeric" value={expiresInHours} onChange={(e) => setExpiresInHours(e.target.value)} className={fieldInputSm} /></Field>
        </div>
        <Field label="Баг">
          <select value={lobbyId} onChange={(e) => setLobbyId(e.target.value)} className={fieldInput}>
            {lobbies.length === 0 && <option value="">Баг алга</option>}
            {lobbies.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Хэзээ">
            <select value={questType} onChange={(e) => setQuestType(e.target.value as QuestType)} className={fieldInput}>
              <option value="DAILY">Өдрийн</option>
              <option value="EMERGENCY">Яаралтай</option>
            </select>
          </Field>
          <Field label="+25% XP авах дүр">
            <select value={bonusClass} onChange={(e) => setBonusClass(e.target.value as CharacterClass | "NONE")} className={fieldInput}>
              <option value="NONE">Байхгүй</option>
              <option value="TANK">Tank</option>
              <option value="MAGE">Mage</option>
              <option value="CLOWN">Clown</option>
            </select>
          </Field>
        </div>
      </div>
      <button
        onClick={() => onSave({ title, description, xpReward: Number(xpReward), coinReward: Number(coinReward), difficulty, questType, pillar, minutes: Number(minutes), lobbyId, bonusClass, expiresInHours: Number(expiresInHours) })}
        disabled={!title.trim() || !description.trim() || !lobbyId}
        className="btn-game mt-5 w-full"
      >
        Үүсгэх
      </button>
    </Sheet>
  );
}
