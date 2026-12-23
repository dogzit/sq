"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { adminMutate } from "@/lib/admin/api";
import type { AdminUser, UserUpdatePayload } from "@/lib/admin/types";
import UserEditModal from "@/components/admin/UserEditModal";
import UserAvatar from "@/components/UserAvatar";
import { DeleteButton, EditButton, Empty, Row } from "@/components/admin/ui";

export default function AdminUsersPage() {
  const { data, reload, requestDelete } = useAdmin();
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

  if (!data) return null;

  async function handleUpdateUser(userId: string, updates: UserUpdatePayload) {
    try {
      const res = await adminMutate("PUT", { type: "user", id: userId, ...updates });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Шинэчлэхэд алдаа гарлаа");
        return;
      }
      toast.success("Хэрэглэгч шинэчлэгдлээ");
      setEditingUser(null);
      reload();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  async function grantPlus(id: string) {
    const res = await adminMutate("PUT", { type: "PLUS_30", id }).catch(() => null);
    if (!res?.ok) return void toast.error("Болсонгүй. Дахин оролдоно уу");
    toast.success("Plus 30 хоног нэмлээ");
    setEditingUser(null);
    reload();
  }

  return (
    <>
      {editingUser && (
        <UserEditModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSave={handleUpdateUser}
          onGrantPlus={grantPlus}
        />
      )}

      <ul className="mx-auto max-w-2xl">
        {data.recentUsers.map((u) => (
          <Row
            key={u.id}
            lead={<UserAvatar user={{ ...u, avatarUrl: null }} size={40} />}
            title={u.displayName}
            detail={`@${u.username}, ${u.email}`}
            meta={<><span>{u.level}-р түвшин</span><span>{u.xp.toLocaleString()} XP</span><span>{(u.coins ?? 0).toLocaleString()} coin</span>{!u.emailVerified && <span className="text-neon-gold">имэйл батлаагүй</span>}</>}
          >
            <EditButton onClick={() => setEditingUser(u)} name={u.displayName} />
            <DeleteButton onClick={() => requestDelete({ type: "user", id: u.id, name: u.displayName })} name={u.displayName} />
          </Row>
        ))}
      </ul>
      {data.recentUsers.length === 0 && <Empty>Хүн алга.</Empty>}
    </>
  );
}
