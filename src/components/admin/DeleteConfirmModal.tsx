"use client";

import Sheet from "@/components/Sheet";
import type { DeleteTarget } from "@/lib/admin/types";

const WHAT_GOES: Record<DeleteTarget["type"], string> = {
  user: "Энэ хүний зураг, XP, coin, чат бүгд хамт устна.",
  quest: "Энэ quest дээр ирсэн зургууд хамт устна.",
  shopItem: "Худалдаж авсан хүмүүсийн цүнхнээс ч алга болно.",
  lobby: "Багийн quest, чат, зургууд хамт устна.",
  contest: "Тэмцээний дүн устна. Хийсэн quest, XP, авсан шагнал үлдэнэ.",
};

export default function DeleteConfirmModal({ target, onClose, onConfirm }: { target: DeleteTarget; onClose: () => void; onConfirm: () => void }) {
  return (
    <Sheet open onClose={onClose} title={`${target.name} устгах уу?`}>
      <p className="text-muted-foreground">{WHAT_GOES[target.type]} Буцаах боломжгүй.</p>
      <div className="mt-5 flex gap-2">
        <button onClick={onClose} className="btn-game flex-1">Үлдээх</button>
        <button onClick={onConfirm} className="btn-game-outline flex-1 !text-neon-red">Устгах</button>
      </div>
    </Sheet>
  );
}
