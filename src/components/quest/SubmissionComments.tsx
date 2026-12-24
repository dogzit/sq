"use client";

import { useState } from "react";
import { Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import SafetyMenu from "@/components/SafetyMenu";
import UserAvatar from "@/components/UserAvatar";
import { ApiError, fetchJson } from "@/lib/swr";

export interface SubmissionComment {
  id: string;
  body: string;
  createdAt: string;
  user: { id: string; username: string; displayName: string; avatarUrl: string | null };
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** What people wrote under one photo, and a line to write more. */
export default function SubmissionComments({ submissionId, comments, myId, ownPhoto, onChange }: {
  submissionId: string;
  comments: SubmissionComment[];
  myId: string | null;
  /** Whoever sent the photo may take away any comment under it */
  ownPhoto: boolean;
  onChange: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/submissions/${submissionId}/comments`;

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    try {
      await work();
      onChange();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    run(async () => {
      await fetchJson(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      setDraft("");
    });
  }

  const erase = (id: string) => run(() => fetchJson(`${url}/${id}`, { method: "DELETE" }));

  return (
    <div className="mt-3 space-y-2.5">
      {comments.length > 0 && (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-2">
              <UserAvatar user={c.user} size={28} />
              <div className="min-w-0 flex-1">
                <div className="text-xs">
                  <span className="font-semibold">{c.user.displayName}</span>
                  <span className="ml-2 text-muted-foreground tnum">{clock(c.createdAt)}</span>
                </div>
                <div className="whitespace-pre-wrap break-words text-sm">{c.body}</div>
              </div>
              {c.user.id === myId ? (
                <button
                  onClick={async () => (await askConfirm({ title: "Сэтгэгдлээ устгах уу?", yes: "Устгах", danger: true })) && erase(c.id)}
                  disabled={busy}
                  aria-label="Сэтгэгдлээ устгах"
                  className="press -mr-2 -mt-2 flex h-11 w-9 flex-shrink-0 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              ) : (
                <SafetyMenu kind="COMMENT" subjectId={c.id} person={c.user} onBlocked={onChange} onRemove={ownPhoto ? () => erase(c.id) : undefined} className="-mr-2 -mt-2 h-11 w-9" />
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={send} className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Сэтгэгдэл бичих..."
          maxLength={300}
          aria-label="Сэтгэгдэл"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-secondary px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-volt/40 placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          aria-label="Сэтгэгдэл илгээх"
          className="press flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-volt text-ink disabled:bg-secondary disabled:text-muted-foreground"
        >
          <Send size={18} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
