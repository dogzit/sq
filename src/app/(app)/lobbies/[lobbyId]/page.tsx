"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import TopBar from "@/components/TopBar";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import Link from "next/link";
import { toast } from "sonner";
import LobbyChat from "@/components/LobbyChat";
import UserAvatar from "@/components/UserAvatar";
import { CLASS_INFO, CLASS_KEYS, type CharacterClassKey } from "@/lib/character-class";
import { ApiError, fetchJson, useLobbies, useUser } from "@/lib/swr";

type Role = "OWNER" | "ADMIN" | "MEMBER";

interface LobbyDetail {
  id: string;
  name: string;
  code: string;
  owner: { id: string; username: string; displayName: string };
  members: {
    xpInLobby: number;
    role: Role;
    characterClass: CharacterClassKey;
    customTitle: string | null;
    user: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      xp: number;
      level: number;
      equippedFrameValue?: string | null;
      isCamping: boolean;
    };
  }[];
  quests: {
    id: string;
    title: string;
    xpReward: number;
    difficulty: string;
    questType: "DAILY" | "EMERGENCY";
    bonusClass: CharacterClassKey | null;
    expiresAt: string;
  }[];
}

export default function LobbyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useUser();
  const { mutate: mutateLobbies } = useLobbies();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lobby, setLobby] = useState<LobbyDetail | null>(null);
  const [tab, setTab] = useState<"members" | "chat" | "quests" | "trivia">("members");
  const [generating, setGenerating] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteUsername, setInviteUsername] = useState("");

  const lobbyId = params.lobbyId as string;

  const load = useCallback(async () => {
    try {
      const d = await fetchJson(`/api/lobbies/${lobbyId}`);
      setLobby(d.lobby);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    }
  }, [lobbyId]);

  useEffect(() => {
    load();
  }, [load]);

  /** POST/PUT/DELETE with one error path. True when it worked. */
  async function send(url: string, method: string, body?: unknown): Promise<boolean> {
    try {
      await fetchJson(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return true;
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
      return false;
    }
  }

  async function generateQuests() {
    setGenerating(true);
    const ok = await send("/api/quests/generate", "POST", { lobbyId });
    if (ok) {
      toast.success("Quest-үүд амжилттай үүслээ!");
      setTab("quests");
      await load();
    }
    setGenerating(false);
  }

  async function startEmergency() {
    if (!confirm("15 минутын EMERGENCY quest эхлүүлэх үү? Бүх гишүүнд мэдэгдэл, имэйл очно.")) return;
    setBusy(true);
    if (await send("/api/quests/emergency", "POST", { lobbyId })) {
      toast.success("⚡ Emergency quest эхэллээ!");
      setTab("quests");
      await load();
    }
    setBusy(false);
  }

  async function chooseClass(characterClass: CharacterClassKey) {
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/class`, "PUT", { characterClass })) {
      toast.success(`${CLASS_INFO[characterClass].emoji} ${characterClass} сонголоо`);
      await load();
    }
    setBusy(false);
  }

  async function removeMember(userId: string, displayName: string) {
    if (!confirm(`${displayName}-г lobby-оос хасах уу? Энэ lobby дахь XP нь устана.`)) return;
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${userId}`, "DELETE")) {
      toast.success("Гишүүнийг хаслаа");
      await load();
    }
    setBusy(false);
  }

  async function leave(myId: string, isLast: boolean) {
    const question = isLast
      ? "Та сүүлийн гишүүн. Гарвал lobby хаагдана. Гарах уу?"
      : "Lobby-оос гарах уу? Энэ lobby дахь XP, title тань устана.";
    if (!confirm(question)) return;
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${myId}`, "DELETE")) {
      toast.success("Lobby-оос гарлаа");
      mutateLobbies();
      router.replace("/lobbies");
      return;
    }
    setBusy(false);
  }

  async function sendInvite() {
    const username = inviteUsername.trim().replace(/^@/, "");
    if (!username) return;
    if (await send("/api/lobbies/invite", "POST", { lobbyId, username })) {
      toast.success(`@${username} урилга илгээлээ!`);
      setInviteUsername("");
      setShowInvite(false);
    }
  }

  function copyCode() {
    navigator.clipboard.writeText(lobby?.code || "");
    toast.success("Код хуулагдлаа!");
  }

  if (!lobby && error) {
    return (
      <>
        <TopBar title="Lobby" showBack />
        <div className="px-4 py-10 max-w-md mx-auto">
          <div className="game-card p-8 text-center space-y-4">
            <div className="text-3xl">🚪</div>
            <p className="text-sm text-muted-foreground">{error}</p>
            <div className="flex gap-2 justify-center">
              <button onClick={load} className="btn-game-outline text-sm px-4">Дахин оролдох</button>
              <Link href="/lobbies" className="btn-game text-sm px-4">Lobby жагсаалт</Link>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!lobby) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-muted-foreground animate-pulse font-display">Loading...</div>
      </div>
    );
  }

  const me = lobby.members.find((m) => m.user.id === user?.id);
  const canManage = me?.role === "OWNER" || me?.role === "ADMIN";
  const canKick = (m: LobbyDetail["members"][number]) =>
    m.user.id !== user?.id &&
    m.role !== "OWNER" &&
    (me?.role === "OWNER" || (me?.role === "ADMIN" && m.role === "MEMBER"));

  const tabs = [
    { key: "members", label: "Members", count: lobby.members.length },
    { key: "chat", label: "Chat", count: null },
    { key: "quests", label: "Quests", count: lobby.quests.length },
    { key: "trivia", label: "Trivia", count: null },
  ] as const;

  return (
    <>
      <TopBar title={lobby.name} showBack />

      <AnimatedList className="px-4 py-4 space-y-4 max-w-2xl mx-auto">
        {/* Invite Code */}
        <AnimatedItem>
          <div className="game-card p-5 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-neon-purple/5 to-neon-blue/5" />
            <p className="relative text-xs text-muted-foreground mb-2">Invite Code</p>
            <button onClick={copyCode} className="relative font-mono text-3xl font-bold tracking-[0.4em] text-foreground hover:text-neon-purple transition-colors">
              {lobby.code}
            </button>
            <p className="relative text-xs text-muted-foreground mt-1">Tap to copy</p>
          </div>
        </AnimatedItem>

        {/* Actions */}
        <AnimatedItem>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={generateQuests} disabled={generating} className="btn-game text-xs text-center disabled:opacity-50">
              {generating ? "..." : "⚡ Quests"}
            </button>
            <Link href="/trivia" className="btn-game-outline text-xs text-center">
              🧠 Trivia
            </Link>
            <button onClick={() => setShowInvite(!showInvite)} className="btn-game-outline text-xs text-center">
              📨 Invite
            </button>
          </div>
        </AnimatedItem>

        {canManage && (
          <AnimatedItem>
            <button
              onClick={startEmergency}
              disabled={busy}
              className="w-full game-card p-3.5 flex items-center gap-3 text-left border-neon-red/30 hover:border-neon-red/60 transition-colors disabled:opacity-50"
            >
              <div className="emoji-ring">🚨</div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-neon-red">Emergency quest эхлүүлэх</div>
                <div className="text-[11px] text-muted-foreground">
                  15 минут · өндөр XP · өдөрт 3 удаа
                </div>
              </div>
            </button>
          </AnimatedItem>
        )}

        {me && (
          <AnimatedItem>
            <div className="game-card p-4 space-y-3">
              <div>
                <h3 className="font-display text-sm font-semibold">Таны class</h3>
                <p className="text-[11px] text-muted-foreground">
                  Class тань quest-ийн bonus class-тай таарвал +25% XP
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Class сонгох">
                {CLASS_KEYS.map((key) => {
                  const active = me.characterClass === key;
                  return (
                    <button
                      key={key}
                      role="radio"
                      aria-checked={active}
                      onClick={() => !active && chooseClass(key)}
                      disabled={busy}
                      className={`py-2.5 px-1 rounded-xl text-center border transition-all disabled:opacity-60 ${
                        active
                          ? "bg-neon-purple/15 border-neon-purple/60"
                          : "bg-secondary border-border hover:border-neon-purple/30"
                      }`}
                    >
                      <div className="text-xl">{CLASS_INFO[key].emoji}</div>
                      <div className={`text-xs font-semibold ${active ? "text-neon-purple" : ""}`}>{key}</div>
                      <div className="text-[10px] text-muted-foreground">{CLASS_INFO[key].hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </AnimatedItem>
        )}

        {showInvite && (
          <AnimatedItem>
            <div className="game-card p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold">Invite by Username</h3>
              <input
                value={inviteUsername}
                onChange={(e) => setInviteUsername(e.target.value)}
                placeholder="@username"
                className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-neon-purple/40 transition-all placeholder:text-muted-foreground/50"
              />
              <div className="flex gap-2">
                <button onClick={sendInvite} className="btn-game flex-1 text-sm">Send Invite</button>
                <button onClick={() => setShowInvite(false)} className="btn-game-outline text-sm px-4">Cancel</button>
              </div>
            </div>
          </AnimatedItem>
        )}

        {/* Tabs */}
        <AnimatedItem>
          <div className="flex border-b border-border">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex-1 py-3 text-xs font-medium tracking-wide transition-all ${
                  tab === t.key
                    ? "text-neon-purple border-b-2 border-neon-purple"
                    : "text-muted-foreground"
                }`}
              >
                {t.label}{t.count != null && ` (${t.count})`}
              </button>
            ))}
          </div>
        </AnimatedItem>

        {/* Tab Content */}
        <AnimatedItem>
          {tab === "members" && (
            <div className="space-y-2">
              {lobby.members.map((m, i) => (
                <div key={m.user.id} className="game-card p-3.5 flex items-center gap-3">
                  <div className="relative">
                    <UserAvatar user={m.user} size={40} />
                    {i === 0 && (
                      <span className="absolute -top-1 -right-1 text-base leading-none">👑</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold">{m.user.displayName}</span>
                      <span title={m.characterClass}>{CLASS_INFO[m.characterClass].emoji}</span>
                      {m.role !== "MEMBER" && (
                        <span className="pill bg-neon-gold/10 text-neon-gold text-[10px]">{m.role}</span>
                      )}
                    </div>
                    {m.customTitle && (
                      <div className="text-[11px] font-semibold text-neon-purple text-glow-purple">{m.customTitle}</div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      @{m.user.username} · Lvl {m.user.level}
                      {m.user.isCamping && " · 🏕️ Offline / Camping"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-neon-gold">{m.xpInLobby}</div>
                    <div className="text-[10px] text-muted-foreground">XP</div>
                  </div>
                  {canKick(m) && (
                    <button
                      onClick={() => removeMember(m.user.id, m.user.displayName)}
                      disabled={busy}
                      aria-label={`${m.user.displayName}-г хасах`}
                      className="w-8 h-8 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {me && (
                <button
                  onClick={() => leave(me.user.id, lobby.members.length === 1)}
                  disabled={busy}
                  className="w-full py-3 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                >
                  Lobby-оос гарах
                </button>
              )}
            </div>
          )}

          {tab === "chat" && <LobbyChat lobbyId={lobby.id} />}

          {tab === "quests" && (
            <div className="space-y-2">
              {lobby.quests.length === 0 ? (
                <div className="game-card p-8 text-center">
                  <p className="text-muted-foreground">No active quests</p>
                  <p className="text-xs text-muted-foreground mt-1">Tap &quot;⚡ Quests&quot; to generate!</p>
                </div>
              ) : (
                lobby.quests.map((q) => (
                  <Link key={q.id} href={`/quests/${q.id}`}>
                    <div className="game-card p-3.5">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold">{q.title}</div>
                        <span className="pill bg-neon-gold/10 text-neon-gold">⚡ {q.xpReward}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {q.questType === "EMERGENCY" && "🚨 EMERGENCY · "}
                        {q.difficulty} · Expires {new Date(q.expiresAt).toLocaleTimeString()}
                        {q.bonusClass && ` · ${CLASS_INFO[q.bonusClass].emoji} +25%`}
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          {tab === "trivia" && (
            <div className="space-y-2">
              <Link href="/trivia" className="game-card p-4 flex items-center gap-3 group">
                <div className="emoji-ring">🧠</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold group-hover:text-neon-purple transition-colors">
                    Тоглох
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Хариулж шагнал ав (Coin + XP)
                  </div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </Link>

              <Link href="/trivia/create" className="game-card p-4 flex items-center gap-3 group">
                <div className="emoji-ring">✍️</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold group-hover:text-neon-purple transition-colors">
                    Асуулт үүсгэх
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Шинэ trivia илгээх — Админ батална
                  </div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </Link>

              <Link href="/trivia/mine" className="game-card p-4 flex items-center gap-3 group">
                <div className="emoji-ring">📝</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold group-hover:text-neon-purple transition-colors">
                    Миний Trivia
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Өөрийн илгээсэн асуултуудын статус
                  </div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </Link>
            </div>
          )}
        </AnimatedItem>
      </AnimatedList>
    </>
  );
}
