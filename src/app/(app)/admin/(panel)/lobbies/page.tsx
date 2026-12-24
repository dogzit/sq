"use client";

import { Gift } from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { adminMutate } from "@/lib/admin/api";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import ClassRequests from "@/components/admin/ClassRequests";
import { DeleteButton, Empty, Row } from "@/components/admin/ui";
import { LEADER_NAMES } from "@/lib/classroom-rules";

export default function AdminLobbiesPage() {
  const { data, reload, requestDelete } = useAdmin();
  if (!data) return null;
  if (data.lobbies.length === 0) return <Empty>Баг алга.</Empty>;

  async function grantPass(id: string) {
    const res = await adminMutate("PUT", { type: "PARTY_PASS_30", id }).catch(() => null);
    if (!res?.ok) return void toast.error("Болсонгүй. Дахин оролдоно уу");
    toast.success("Багийн пасс 30 хоног нэмлээ");
    reload();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <ClassRequests />
      <ul>
        {data.lobbies.map((lobby) => (
          <Row
            key={lobby.id}
            title={lobby.kind === "CLASSROOM" ? `${lobby.name}, ${lobby.school}` : lobby.name}
            detail={`${LEADER_NAMES[lobby.kind].OWNER} ${lobby.owner.displayName}, код ${lobby.code}`}
            meta={<>{lobby.kind === "FAMILY" && <span>гэр бүл</span>}{lobby.kind === "CLASSROOM" && <span className={lobby.approvedAt ? "text-volt" : ""}>{lobby.approvedAt ? "баталсан анги" : "батлаагүй анги"}</span>}<span>{lobby._count.members} хүн</span><span>{lobby._count.quests} quest</span>{lobby.passUntil && <span>пасс {mongoliaDateKey(new Date(lobby.passUntil))}</span>}{!lobby.isActive && <span className="text-neon-red">хаагдсан</span>}</>}
          >
            {lobby.kind === "TEAM" && <button onClick={() => grantPass(lobby.id)} aria-label={`${lobby.name} багт пасс 30 хоног бэлэглэх`} title="Пасс 30 хоног бэлэглэх" className="press flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-volt"><Gift size={18} aria-hidden="true" /></button>}
            <DeleteButton onClick={() => requestDelete({ type: "lobby", id: lobby.id, name: lobby.name })} name={lobby.name} />
          </Row>
        ))}
      </ul>
    </div>
  );
}
