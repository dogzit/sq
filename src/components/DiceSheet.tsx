"use client";

import Link from "next/link";
import ItemArt from "@/components/ItemArt";
import Sheet from "@/components/Sheet";
import { useShop } from "@/lib/swr";

const DICE = [
  { golden: false, name: "Шоо", text: "Санамсаргүй өөр quest", rarity: "COMMON" },
  { golden: true, name: "Алтан шоо", text: "Хэцүү ч шагнал ихтэй quest", rarity: "RARE" },
];

/** Pick the dice that swaps a team quest for a new one. */
export default function DiceSheet({ open, onClose, onRoll, rolling }: { open: boolean; onClose: () => void; onRoll: (golden: boolean) => void; rolling: boolean }) {
  const { purchased, isLoading } = useShop();
  const count = (golden: boolean) =>
    (purchased as { used: boolean; item: { itemType: string; value: string } }[])
      .filter((p) => !p.used && p.item.itemType === "QUEST_REROLL" && (p.item.value === "hard") === golden).length;

  return (
    <Sheet open={open} onClose={onClose} title="Quest солих">
      <p className="mb-4 leading-relaxed text-muted-foreground">Энэ quest багаас алга болж, оронд нь шинэ quest ирнэ.</p>
      {isLoading ? (
        <div className="skeleton-shimmer h-40 rounded-2xl" />
      ) : (
        <ul className="space-y-2.5">
          {DICE.map((d) => {
            const n = count(d.golden);
            return (
              <li key={d.name} className="flex items-center gap-3.5 rounded-2xl bg-secondary p-3.5">
                <span className={rolling && n > 0 ? "animate-wiggle" : ""}><ItemArt item={{ itemType: "QUEST_REROLL", rarity: d.rarity, iconEmoji: "" }} size={52} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-tight">{d.name} <span className="font-medium text-muted-foreground tnum">{n}</span></span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{d.text}</span>
                </span>
                {n > 0 ? (
                  <button onClick={() => onRoll(d.golden)} disabled={rolling} className="btn-game flex-shrink-0">Хаях</button>
                ) : (
                  <Link href="/shop" className="btn-game-outline flex-shrink-0">Авах</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
