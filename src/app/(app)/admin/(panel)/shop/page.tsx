"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { adminMutate } from "@/lib/admin/api";
import type { AdminShopItem, ShopItemPayload } from "@/lib/admin/types";
import ShopItemModal, { ITEM_TYPE_MN } from "@/components/admin/ShopItemModal";
import { AddButton, DeleteButton, EditButton, Empty, Row } from "@/components/admin/ui";

export default function AdminShopPage() {
  const { data, reload, requestDelete } = useAdmin();
  const [editingShop, setEditingShop] = useState<AdminShopItem | null>(null);
  const [creatingShop, setCreatingShop] = useState(false);

  if (!data) return null;

  async function handleSaveShopItem(item: ShopItemPayload) {
    try {
      const method = item.id ? "PUT" : "POST";
      const res = await adminMutate(method, { type: "shopItem", ...item });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Хадгалахад алдаа гарлаа");
        return;
      }
      toast.success(item.id ? "Шинэчлэгдлээ" : "Үүсгэлээ");
      setEditingShop(null);
      setCreatingShop(false);
      reload();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  return (
    <>
      {(editingShop || creatingShop) && (
        <ShopItemModal
          item={editingShop}
          onClose={() => {
            setEditingShop(null);
            setCreatingShop(false);
          }}
          onSave={handleSaveShopItem}
        />
      )}

      <div className="mx-auto max-w-2xl">
        <AddButton onClick={() => setCreatingShop(true)}>Шинэ бараа</AddButton>
        {data.shopItems.length === 0 && <Empty>Бараа алга.</Empty>}
        <ul className="mt-3">
          {data.shopItems.map((item) => (
            <Row
              key={item.id}
              lead={<span className="w-10 flex-shrink-0 text-center text-2xl" aria-hidden="true">{item.iconEmoji}</span>}
              title={item.name}
              detail={item.description}
              meta={<><span className="text-neon-gold">{item.price} coin</span><span>{ITEM_TYPE_MN[item.itemType]}</span><span>{item._count.purchases} удаа авсан</span></>}
            >
              <EditButton onClick={() => setEditingShop(item)} name={item.name} />
              <DeleteButton onClick={() => requestDelete({ type: "shopItem", id: item.id, name: item.name })} name={item.name} />
            </Row>
          ))}
        </ul>
      </div>
    </>
  );
}
