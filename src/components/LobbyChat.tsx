"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CornerUpLeft, MessageCircle, SendHorizontal, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import SafetyMenu from "@/components/SafetyMenu";
import UserAvatar from "@/components/UserAvatar";
import { ApiError, fetchJson, useBlocks, useUser } from "@/lib/swr";
import { getPusherClient, lobbyChannelName } from "@/lib/pusher-client";

interface ChatMessage {
  id: string;
  body: string;
  createdAt: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    equippedFrameValue?: string | null;
  };
  replyTo?: {
    id: string;
    body: string;
    user: { id: string; username: string; displayName: string };
  } | null;
}

function renderBodyWithMentions(body: string) {
  const parts = body.split(/(@[a-zA-Z0-9_]+)/g);
  return parts.map((p, i) =>
    p.startsWith("@") ? (
      <span key={i} className="font-semibold underline">
        {p}
      </span>
    ) : (
      <span key={i}>{p}</span>
    )
  );
}

const PAGE_SIZE = 50;

const clock = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** `canManage`: leaders of the team may take away any message. */
export default function LobbyChat({ lobbyId, canManage = false, className = "h-[64dvh]" }: { lobbyId: string; canManage?: boolean; className?: string }) {
  const { user } = useUser();
  const { blocked } = useBlocks();
  const [all, setMessages] = useState<ChatMessage[]>([]);
  // Live messages come to the whole group, so a blocked person is hidden here as well
  const messages = useMemo(() => all.filter((m) => !blocked.some((b) => b.id === m.user.id)), [all, blocked]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastBottomIdRef = useRef<string | null>(null);

  // Initial load
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setHasMore(true);
    fetchJson(`/api/lobbies/${lobbyId}/messages`)
      .then((d) => {
        if (!alive) return;
        const list: ChatMessage[] = d.messages || [];
        setMessages(list);
        setHasMore(list.length === PAGE_SIZE);
      })
      .catch(() => toast.error("Уншиж чадсангүй. Дахин оролдоно уу"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [lobbyId]);

  /** Take a deleted message off the screen, and out of the answers that quote it. */
  function forget(id: string) {
    setMessages((prev) => prev.filter((m) => m.id !== id).map((m) => (m.replyTo?.id === id ? { ...m, replyTo: null } : m)));
    setReplyTo((r) => (r?.id === id ? null : r));
  }

  async function erase(id: string) {
    try {
      await fetchJson(`/api/lobbies/${lobbyId}/messages/${id}`, { method: "DELETE" });
      forget(id);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    }
  }

  // Live updates via Pusher
  useEffect(() => {
    const client = getPusherClient();
    if (!client) return;
    const channel = client.subscribe(lobbyChannelName(lobbyId));
    const onNew = (m: ChatMessage) => {
      setMessages((prev) => (prev.find((p) => p.id === m.id) ? prev : [...prev, m]));
    };
    const onGone = ({ id }: { id: string }) => forget(id);
    channel.bind("chat:new", onNew);
    channel.bind("chat:gone", onGone);
    return () => {
      channel.unbind("chat:new", onNew);
      channel.unbind("chat:gone", onGone);
      client.unsubscribe(lobbyChannelName(lobbyId));
    };
  }, [lobbyId]);

  // Auto-scroll to bottom only when a NEW bottom message arrives (not when older
  // messages get prepended by pagination).
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last) return;
    if (lastBottomIdRef.current === last.id) return;
    lastBottomIdRef.current = last.id;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // Infinite-scroll: when user scrolls near top, load older page.
  async function loadOlder() {
    const el = scrollRef.current;
    if (!el || loadingMore || !hasMore || loading) return;
    const oldest = messages[0];
    if (!oldest) return;
    setLoadingMore(true);
    const prevHeight = el.scrollHeight;
    const prevTop = el.scrollTop;
    try {
      const res = await fetch(
        `/api/lobbies/${lobbyId}/messages?before=${encodeURIComponent(oldest.createdAt)}`,
      );
      const d = await res.json();
      const older: ChatMessage[] = d.messages || [];
      if (older.length === 0) {
        setHasMore(false);
        return;
      }
      if (older.length < PAGE_SIZE) setHasMore(false);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const merged = older.filter((m) => !seen.has(m.id));
        return [...merged, ...prev];
      });
      // Restore scroll position so user's view doesn't jump.
      requestAnimationFrame(() => {
        const node = scrollRef.current;
        if (!node) return;
        node.scrollTop = node.scrollHeight - prevHeight + prevTop;
      });
    } finally {
      setLoadingMore(false);
    }
  }

  function onScrollContainer(e: React.UIEvent<HTMLDivElement>) {
    if (e.currentTarget.scrollTop < 120) loadOlder();
  }

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/lobbies/${lobbyId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, replyToId: replyTo?.id ?? null }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(d.error || `Илгээж чадсангүй (${res.status})`);
        return;
      }
      setDraft("");
      setReplyTo(null);
      if (d.message) {
        setMessages((prev) =>
          prev.find((p) => p.id === d.message.id) ? prev : [...prev, d.message]
        );
      }
    } finally {
      setSending(false);
    }
  }

  function startReply(m: ChatMessage) {
    setReplyTo(m);
    inputRef.current?.focus();
  }

  return (
    <div className={`flex flex-col overflow-hidden rounded-3xl bg-secondary/60 ${className}`}>
      <div
        ref={scrollRef}
        onScroll={onScrollContainer}
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-4"
        role="log"
        aria-label="Багийн чат"
      >
        {loadingMore && <p className="py-2 text-center text-sm text-muted-foreground">Хуучныг ачаалж байна...</p>}
        {!hasMore && messages.length > 0 && !loading && (
          <p className="pb-4 text-center text-sm text-muted-foreground">Чат эндээс эхэлсэн</p>
        )}
        {loading ? (
          <p className="py-10 text-center text-muted-foreground">Ачаалж байна...</p>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <MessageCircle size={42} strokeWidth={1.6} className="text-neon-violet" aria-hidden="true" />
            <p className="mt-3 max-w-[22ch] text-muted-foreground">Нам гүм байна. Эхний үгийг чи хэл.</p>
          </div>
        ) : (
          messages.map((m, i) => {
            const mine = m.user.id === user?.id;
            const first = messages[i - 1]?.user.id !== m.user.id;
            const last = messages[i + 1]?.user.id !== m.user.id;
            return (
              <div key={m.id} className={`group flex items-end gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${mine ? "flex-row-reverse" : ""} ${first ? "mt-4" : "mt-1"}`}>
                {!mine && <div className="w-8 flex-shrink-0">{last && <UserAvatar user={m.user} size={32} />}</div>}
                <div className={`flex min-w-0 max-w-[74%] flex-col ${mine ? "items-end" : "items-start"}`}>
                  {first && !mine && <span className="mb-1 px-1 text-[13px] font-semibold text-muted-foreground">{m.user.displayName}</span>}
                  <div className={`max-w-full rounded-2xl px-3.5 py-2 text-[15px] leading-snug [overflow-wrap:anywhere] ${mine ? "bg-volt text-ink" : "bg-card"} ${last ? (mine ? "rounded-br-md" : "rounded-bl-md") : ""}`}>
                    {m.replyTo && (
                      <span className={`mb-1.5 block rounded-lg px-2.5 py-1.5 text-[13px] ${mine ? "bg-ink/12" : "bg-secondary"}`}>
                        <span className="block truncate font-bold">{m.replyTo.user.displayName}</span>
                        <span className="block truncate">{m.replyTo.body}</span>
                      </span>
                    )}
                    {renderBodyWithMentions(m.body)}
                  </div>
                  {last && <time dateTime={m.createdAt} className="mt-1 px-1 text-[12px] text-muted-foreground tnum">{clock(m.createdAt)}</time>}
                </div>
                <button
                  onClick={() => startReply(m)}
                  className={`relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-opacity before:absolute before:-inset-1.5 before:content-[''] focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 ${last ? "mb-5" : ""}`}
                  aria-label={`Хариулах: ${m.user.displayName}`}
                >
                  <CornerUpLeft size={16} aria-hidden="true" />
                </button>
                {mine && (
                  <button
                    onClick={async () => (await askConfirm({ title: "Зурвасаа устгах уу?", text: "Бүх хүний чатнаас арилна.", yes: "Устгах", danger: true })) && erase(m.id)}
                    className={`relative -mr-1 flex h-8 w-7 flex-shrink-0 items-center justify-center text-muted-foreground transition-opacity before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 ${last ? "mb-5" : ""}`}
                    aria-label="Зурвасаа устгах"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                )}
                {!mine && <SafetyMenu kind="MESSAGE" subjectId={m.id} person={m.user} onRemove={canManage ? () => erase(m.id) : undefined} className={`-ml-1 h-8 w-7 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] ${last ? "mb-5" : ""}`} />}
              </div>
            );
          })
        )}
      </div>

      {replyTo && (
        <div className="flex items-center gap-2 bg-card px-4 py-1.5">
          <CornerUpLeft size={18} className="flex-shrink-0 text-volt" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-sm">
            <div className="truncate font-semibold">{replyTo.user.displayName}</div>
            <div className="truncate text-muted-foreground">{replyTo.body}</div>
          </div>
          <button onClick={() => setReplyTo(null)} className="-mr-2 flex h-11 w-11 items-center justify-center text-muted-foreground" aria-label="Хариулахаа болих">
            <X size={19} aria-hidden="true" />
          </button>
        </div>
      )}
      <form onSubmit={send} className="flex gap-2 bg-card p-2.5">
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={replyTo ? "Хариугаа бич" : "Юу гэж хэлэх вэ?"}
          aria-label="Зурвас"
          maxLength={500}
          className="h-12 min-w-0 flex-1 rounded-xl border border-border bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus:border-volt"
        />
        <button type="submit" disabled={!draft.trim() || sending} aria-label="Илгээх" className="press flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-volt text-ink disabled:opacity-40">
          <SendHorizontal size={21} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
