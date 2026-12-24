"use client";

import { useState } from "react";
import ContestCreateModal from "@/components/admin/ContestCreateModal";
import { AddButton, DeleteButton, Empty, Row } from "@/components/admin/ui";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { MIN_CLASSES } from "@/lib/contest-rules";
import { eventWhen } from "@/lib/events";

const words = (key: string) => `${Number(key.slice(5, 7))}-р сарын ${Number(key.slice(8))}`;

export default function AdminContestsPage() {
  const { data, reload, requestDelete } = useAdmin();
  const [creating, setCreating] = useState(false);
  if (!data) return null;
  const enough = data.classes.length >= MIN_CLASSES;

  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-4 text-muted-foreground">Хэдэн анги нийлж дөрвөн боссыг унагана. Нэг сурагчид хамгийн олон цохилт ногдсон тал түрүүлнэ.</p>
      {enough ? (
        <AddButton onClick={() => setCreating(true)}>Шинэ тэмцээн</AddButton>
      ) : (
        <p className="rounded-2xl bg-secondary px-4 py-3">Баталсан {MIN_CLASSES} анги хэрэгтэй. Одоо {data.classes.length} байна.</p>
      )}
      {data.contests.length === 0 ? (
        <Empty>Тэмцээн алга.</Empty>
      ) : (
        <ul className="mt-4">
          {data.contests.map((c) => (
            <Row
              key={c.id}
              title={c.title}
              detail={c.classes.map((x) => `${x.name}, ${x.school}`).join(" · ")}
              meta={<><span>{words(c.first)} – {words(c.last)}</span><span>{c.finishedAt ? "дүн гарсан" : eventWhen(c).toLowerCase()}</span></>}
            >
              <DeleteButton onClick={() => requestDelete({ type: "contest", id: c.id, name: c.title })} name={c.title} />
            </Row>
          ))}
        </ul>
      )}
      {creating && (
        <ContestCreateModal
          classes={data.classes}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
