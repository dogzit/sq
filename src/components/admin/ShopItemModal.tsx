"use client";

import { useState } from "react";
import type { AdminShopItem, ShopItemPayload } from "@/lib/admin/types";
import type { ShopItemType } from "@/generated/prisma/client";
import { fieldInput } from "@/lib/admin/styles";
import Sheet from "@/components/Sheet";
import { Field } from "./ui";

export const ITEM_TYPE_MN: Record<ShopItemType, string> = {
  TITLE: "Цол",
  AVATAR_FRAME: "Хүрээ",
  XP_BOOST: "XP өсгөгч",
  QUEST_REROLL: "Quest солигч",
  BUFF: "Найздаа өгөх хүч",
  DEBUFF: "Шоглоом",
};

const VALUE_HINT: Record<ShopItemType, string> = {
  TITLE: "Нэрийн доор гарах үг",
  AVATAR_FRAME: "Хүрээний код, жишээ нь neon-ring",
  XP_BOOST: "XP үржүүлэгч, 1.3 бол +30%",
  QUEST_REROLL: "1 бол энгийн шоо, hard бол алтан шоо",
  BUFF: "XP үржүүлэгч, 1.25 бол +25%",
  DEBUFF: "XP үржүүлэгч, 0.75 бол -25%",
};

export default function ShopItemModal({ item, onClose, onSave }: {
  item: AdminShopItem | null;
  onClose: () => void;
  onSave: (payload: ShopItemPayload) => void;
}) {
  const [name, setName] = useState(item?.name || "");
  const [description, setDescription] = useState(item?.description || "");
  const [price, setPrice] = useState(String(item?.price ?? 100));
  const [itemType, setItemType] = useState<ShopItemType>(item?.itemType || "TITLE");
  const [value, setValue] = useState(item?.value || "");
  const [hours, setHours] = useState(String(item?.durationHours ?? 24));
  const [iconEmoji, setIconEmoji] = useState(item?.iconEmoji || "🎁");

  return (
    <Sheet open onClose={onClose} title={item ? `${item.name} засах` : "Шинэ бараа"}>
      <div className="space-y-4">
        <div className="grid grid-cols-[5rem_1fr] gap-3">
          <Field label="Зураг"><input type="text" value={iconEmoji} onChange={(e) => setIconEmoji(e.target.value)} className={`${fieldInput} text-center`} /></Field>
          <Field label="Нэр"><input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={fieldInput} /></Field>
        </div>
        <Field label="Тайлбар"><input type="text" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} className={fieldInput} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Төрөл">
            <select value={itemType} onChange={(e) => setItemType(e.target.value as ShopItemType)} className={fieldInput}>
              {Object.entries(ITEM_TYPE_MN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Үнэ, coin" hint="0 бол зарахгүй: event, тэмцээнээр л авна."><input type="number" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={fieldInput} /></Field>
        </div>
        <Field label="Утга" hint={VALUE_HINT[itemType]}><input type="text" value={value} onChange={(e) => setValue(e.target.value)} maxLength={100} className={fieldInput} /></Field>
        {["XP_BOOST", "BUFF", "DEBUFF"].includes(itemType) && (
          <Field label="Үргэлжлэх хугацаа, цаг"><input type="number" inputMode="numeric" min={1} max={168} value={hours} onChange={(e) => setHours(e.target.value)} className={fieldInput} /></Field>
        )}
      </div>
      <button
        onClick={() => onSave({ ...(item?.id ? { id: item.id } : {}), name, description, price: Number(price), itemType, value, iconEmoji, durationHours: Number(hours) || 24 })}
        disabled={!name.trim() || !description.trim() || !value.trim()}
        className="btn-game mt-5 w-full"
      >
        {item ? "Хадгалах" : "Үүсгэх"}
      </button>
    </Sheet>
  );
}
