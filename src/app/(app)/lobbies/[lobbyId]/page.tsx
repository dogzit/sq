"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import TopBar from "@/components/TopBar";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import Link from "next/link";
import { motion } from "framer-motion";
import { Brain, ChevronRight, Copy, Crown, Images, LogOut, PenLine, QrCode, Share2, Siren, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import BossStage from "@/components/boss/BossStage";
import { askConfirm } from "@/components/Confirm";
import InviteSheet, { copyText, shareTeam } from "@/components/InviteSheet";
import QuestCard from "@/components/QuestCard";
import LobbyChat from "@/components/LobbyChat";
import TitleTag from "@/components/TitleTag";
import UserAvatar from "@/components/UserAvatar";
import { CLASS_INFO, CLASS_KEYS, type CharacterClassKey } from "@/lib/character-class";
import { ApiError, fetchJson, useBoss, useLobbies, useUser } from "@/lib/swr";
import { timeWords } from "@/lib/time-words";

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
    user: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      xp: number;
      level: number;
      equippedFrameValue?: string | null;
      equippedTitle?: string | null;
      isCamping: boolean;
    };
  }[];
  quests: {
    id: string;
    title: string;
    description: string;
    pillar: string | null;
    minutes: number;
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
  const [tab, setTab] = useState<"members" | "chat" | "quests" | "trivia">("quests");
  const [generating, setGenerating] = useState(false);
  const [showInvite, setShowInvite] = useState(false);

  const lobbyId = params.lobbyId as string;
  const { battle } = useBoss(lobbyId);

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
      toast.success("Шинэ quest ирлээ!");
      setTab("quests");
      await load();
    }
    setGenerating(false);
  }

  async function startEmergency() {
    if (!(await askConfirm({ title: "Яаралтай quest эхлүүлэх үү?", text: "15 минут үргэлжилнэ. Бүх гишүүнд мэдэгдэл, имэйл очно.", yes: "Эхлүүлэх", danger: true }))) return;
    setBusy(true);
    if (await send("/api/quests/emergency", "POST", { lobbyId })) {
      toast.success("Яаралтай quest эхэллээ!");
      setTab("quests");
      await load();
    }
    setBusy(false);
  }

  async function chooseClass(characterClass: CharacterClassKey) {
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/class`, "PUT", { characterClass })) {
      toast.success(`${CLASS_INFO[characterClass].emoji} ${CLASS_INFO[characterClass].mn} сонголоо`);
      await load();
    }
    setBusy(false);
  }

  async function removeMember(userId: string, displayName: string) {
    if (!(await askConfirm({ title: `${displayName}-г багаас хасах уу?`, text: "Энэ баг дахь XP нь устана. Хуучин кодоороо дахин орж чадахгүй, чи урьвал л буцаж ирнэ.", yes: "Хасах", danger: true }))) return;
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${userId}`, "DELETE")) {
      toast.success("Гишүүнийг хаслаа");
      await load();
    }
    setBusy(false);
  }

  async function leave(myId: string, isLast: boolean) {
    const text = isLast ? "Чи сүүлийн гишүүн. Гарвал баг хаагдана." : "Энэ баг дахь XP чинь устана.";
    if (!(await askConfirm({ title: "Багаас гарах уу?", text, yes: "Гарах", danger: true }))) return;
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${myId}`, "DELETE")) {
      toast.success("Багаас гарлаа");
      mutateLobbies();
      router.replace("/lobbies");
      return;
    }
    setBusy(false);
  }

  if (!lobby && error) {
    return (
      <>
        <TopBar title="Баг" showBack />
        <div className="px-4 py-10 max-w-md mx-auto">
          <div className="game-card p-7 text-center">
            <p className="text-[15px] font-semibold">{error}</p>
            <div className="mt-4 flex justify-center gap-3">
              <button onClick={load} className="btn-game-outline">Дахин оролдох</button>
              <Link href="/lobbies" className="btn-game">Миний баг</Link>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!lobby) {
    return (
      <>
        <TopBar title="Баг" showBack />
        <div className="skeleton-shimmer h-[30rem]" />
      </>
    );
  }

  const time = timeWords(battle?.minutes ?? 0);
  const me = lobby.members.find((m) => m.user.id === user?.id);
  const canManage = me?.role === "OWNER" || me?.role === "ADMIN";
  const canKick = (m: LobbyDetail["members"][number]) =>
    m.user.id !== user?.id &&
    m.role !== "OWNER" &&
    (me?.role === "OWNER" || (me?.role === "ADMIN" && m.role === "MEMBER"));

  const tabs = [
    { key: "quests", label: "Quest", count: lobby.quests.length },
    { key: "chat", label: "Чат", count: null },
    { key: "members", label: "Гишүүд", count: lobby.members.length },
    { key: "trivia", label: "Асуулт", count: null },
  ] as const;

  return (
    <>
      <div className="relative">
        <TopBar overlay title={lobby.name} showBack />
        <BossStage lobbyId={lobbyId} />
      </div>

      <AnimatedList className="px-4 py-5 space-y-5 max-w-2xl mx-auto">
        {/* Invite Code */}
        <AnimatedItem>
          <div className="flex items-stretch gap-2.5">
            <button onClick={() => copyText(lobby.code, "Код хуулагдлаа!")} aria-label={`Код ${lobby.code}, хуулах`} className="press flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl bg-secondary px-4 py-2.5">
              <span className="text-left">
                <span className="block text-xs text-muted-foreground">Багийн код</span>
                <span className="block font-mono text-xl font-bold tracking-[0.18em]">{lobby.code}</span>
              </span>
              <Copy size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
            <button onClick={() => shareTeam(lobby)} aria-label="Урих холбоос илгээх" className="btn-game flex w-14 items-center justify-center !px-0">
              <Share2 size={21} aria-hidden="true" />
            </button>
            <button
              onClick={() => setShowInvite(true)}
              aria-label="QR код, нэрээр урих"
              className="btn-game-outline flex w-14 items-center justify-center !px-0"
            >
              <QrCode size={21} aria-hidden="true" />
            </button>
          </div>

          <InviteSheet open={showInvite} onClose={() => setShowInvite(false)} team={lobby} canManage={canManage} onChange={load} />

          {battle && battle.hits > 0 && (
            <Link href={`/recap?team=${lobbyId}`} className="press mt-2.5 flex min-h-[3.25rem] items-center gap-3 rounded-2xl bg-secondary px-4 py-2">
              <Images size={21} className="flex-shrink-0 text-neon-pink" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                {time.value} {time.unit} утасгүй, {battle.hits} quest
              </span>
              <span className="inline-flex items-center gap-0.5 text-sm font-bold text-volt">Story карт <ChevronRight size={17} aria-hidden="true" /></span>
            </Link>
          )}
        </AnimatedItem>

        {/* Tabs */}
        <AnimatedItem>
          <div role="tablist" className="scroll-mt-20 grid grid-cols-4 gap-1 rounded-2xl bg-secondary p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={(e) => {
                  setTab(t.key);
                  // The chat fills the screen, so bring it up from under the boss
                  if (t.key === "chat") e.currentTarget.parentElement?.scrollIntoView({ block: "start" });
                }}
                className={`relative isolate min-h-11 rounded-xl text-[13px] font-bold transition-colors ${tab === t.key ? "text-ink" : "text-muted-foreground"}`}
              >
                {tab === t.key && (
                  <motion.span layoutId="lobby-tab" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
                )}
                {t.label}
                {t.count != null && <span className="ml-1 font-medium tnum">{t.count}</span>}
              </button>
            ))}
          </div>
        </AnimatedItem>

        {/* Tab Content */}
        <AnimatedItem>
          {tab === "members" && (
            <div className="space-y-2.5">
              {me && (
                <div className="pb-3">
                  <h3 className="font-display text-base font-bold">Чиний дүр</h3>
                  <p className="text-[13px] text-muted-foreground">Дүртэй чинь таарсан quest XP +25%</p>
                  <div className="mt-3 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Дүр сонгох">
                    {CLASS_KEYS.map((key) => {
                      const active = me.characterClass === key;
                      return (
                        <button
                          key={key}
                          role="radio"
                          aria-checked={active}
                          onClick={() => !active && chooseClass(key)}
                          disabled={busy}
                          className={`press rounded-2xl px-1 py-3 text-center disabled:opacity-60 ${active ? "bg-volt text-ink" : "bg-secondary"}`}
                        >
                          <span className="block text-3xl">{CLASS_INFO[key].emoji}</span>
                          <span className="mt-1 block text-[15px] font-bold">{CLASS_INFO[key].mn}</span>
                          <span className={`block text-xs ${active ? "" : "text-muted-foreground"}`}>{CLASS_INFO[key].hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {lobby.members.map((m, i) => (
                <div key={m.user.id} className="game-card p-3.5 flex items-center gap-3">
                  <div className="relative">
                    <UserAvatar user={m.user} size={40} />
                    {i === 0 && (
                      <Crown size={18} fill="currentColor" className="absolute -right-1 -top-2 rotate-12 text-neon-gold" aria-label="Тэргүүлэгч" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold">{m.user.displayName}</span>
                      <span title={CLASS_INFO[m.characterClass].mn}>{CLASS_INFO[m.characterClass].emoji}</span>
                      {m.role !== "MEMBER" && (
                        <span className="text-xs font-semibold text-neon-gold">{m.role === "OWNER" ? "Ахлагч" : "Админ"}</span>
                      )}
                    </div>
                    {m.user.equippedTitle && <TitleTag title={m.user.equippedTitle} className="mt-0.5" />}
                    <div className="text-xs text-muted-foreground">
                      {m.user.level}-р түвшин{m.user.isCamping && ", аялалд яваа"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-base font-bold text-volt tnum">{m.xpInLobby}</div>
                    <div className="text-xs text-muted-foreground">XP</div>
                  </div>
                  {canKick(m) && (
                    <button
                      onClick={() => removeMember(m.user.id, m.user.displayName)}
                      disabled={busy}
                      aria-label={`${m.user.displayName}-г хасах`}
                      className="-mr-2 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-destructive disabled:opacity-50"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
              {me && (
                <button
                  onClick={() => leave(me.user.id, lobby.members.length === 1)}
                  disabled={busy}
                  className="flex min-h-12 w-full items-center justify-center gap-2 text-sm font-semibold text-muted-foreground hover:text-destructive disabled:opacity-50"
                >
                  <LogOut size={17} aria-hidden="true" /> Багаас гарах
                </button>
              )}
            </div>
          )}

          {tab === "chat" && <LobbyChat lobbyId={lobby.id} canManage={canManage} />}

          {tab === "quests" && (
            <div className="space-y-2.5">
              {lobby.quests.length === 0 && (
                <p className="py-4 text-center text-[15px] text-muted-foreground">Идэвхтэй quest алга. Шинийг гаргаад үз.</p>
              )}
              {lobby.quests.map((q) => (
                <QuestCard key={q.id} quest={q} />
              ))}
              <div className="flex gap-3 pt-2">
                <button onClick={generateQuests} disabled={generating} className="btn-game inline-flex flex-1 items-center justify-center gap-2">
                  <Sparkles size={18} aria-hidden="true" /> {generating ? "Зохиож байна..." : "Шинэ quest"}
                </button>
                {canManage && (
                  <button onClick={startEmergency} disabled={busy} className="btn-game btn-pink inline-flex flex-1 items-center justify-center gap-2">
                    <Siren size={18} aria-hidden="true" /> Яаралтай
                  </button>
                )}
              </div>
              {canManage && <p className="text-center text-[13px] text-muted-foreground">Яаралтай quest 15 минут үргэлжилнэ, өдөрт 3 удаа.</p>}
            </div>
          )}

          {tab === "trivia" && (
            <div className="space-y-2.5">
              {[
                { href: "/trivia", icon: Brain, title: "Тоглох", text: "Зөв хариулж coin, XP ав" },
                { href: "/trivia/create", icon: PenLine, title: "Асуулт зохиох", text: "Админ батлаад бүгдэд гарна" },
              ].map(({ href, icon: Icon, title, text }) => (
                <Link key={href} href={href} className="game-card flex items-center gap-3 p-4">
                  <Icon size={26} className="flex-shrink-0 text-volt" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block text-[15px] font-bold">{title}</span>
                    <span className="block text-[13px] text-muted-foreground">{text}</span>
                  </span>
                  <ChevronRight size={20} className="text-muted-foreground" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </AnimatedItem>
      </AnimatedList>
    </>
  );
}
