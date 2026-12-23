"use client";

import { useAdmin } from "@/lib/admin/AdminProvider";
import { DeleteButton, Empty, Row } from "@/components/admin/ui";

export default function AdminLobbiesPage() {
  const { data, requestDelete } = useAdmin();
  if (!data) return null;
  if (data.lobbies.length === 0) return <Empty>Баг алга.</Empty>;

  return (
    <ul className="mx-auto max-w-2xl">
      {data.lobbies.map((lobby) => (
        <Row
          key={lobby.id}
          title={lobby.name}
          detail={`Ахлагч ${lobby.owner.displayName}, код ${lobby.code}`}
          meta={<><span>{lobby._count.members} хүн</span><span>{lobby._count.quests} quest</span>{!lobby.isActive && <span className="text-neon-red">хаагдсан</span>}</>}
        >
          <DeleteButton onClick={() => requestDelete({ type: "lobby", id: lobby.id, name: lobby.name })} name={lobby.name} />
        </Row>
      ))}
    </ul>
  );
}
