"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { Megaphone } from "lucide-react";
import { fieldInput } from "@/lib/admin/styles";
import { Field } from "@/components/admin/ui";

export default function AdminBroadcastPage() {
  const { data } = useAdmin();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [lobbyId, setLobbyId] = useState<string>("ALL");
  const [sending, setSending] = useState(false);

  async function send() {
    if (!title || !body) {
      toast.error("Гарчиг, текстээ бичнэ үү");
      return;
    }
    setSending(true);
    try {
      const r = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          lobbyId: lobbyId === "ALL" ? null : lobbyId,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(d.error || "Алдаа");
        return;
      }
      toast.success(`${d.sent} хүнд илгээлээ`);
      setTitle("");
      setBody("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Field label="Хэнд">
        <select value={lobbyId} onChange={(e) => setLobbyId(e.target.value)} className={fieldInput}>
          <option value="ALL">Бүх хүнд</option>
          {data?.lobbies.map((l) => <option key={l.id} value={l.id}>{l.name} баг</option>)}
        </select>
      </Field>
      <Field label="Гарчиг"><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={fieldInput} /></Field>
      <Field label="Текст"><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} className={`${fieldInput} resize-none`} /></Field>
      <button onClick={send} disabled={sending || !title.trim() || !body.trim()} className="btn-game inline-flex w-full items-center justify-center gap-2">
        <Megaphone size={19} aria-hidden="true" /> {sending ? "Илгээж байна..." : "Илгээх"}
      </button>
      <p className="text-sm text-muted-foreground">Илгээсний дараа буцааж авах боломжгүй. Хүн бүрийн мэдэгдэлд шууд очно.</p>
    </div>
  );
}
