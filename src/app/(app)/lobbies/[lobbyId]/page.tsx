"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import TopBar from "@/components/TopBar";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import Link from "next/link";
import { motion } from "framer-motion";
import { Brain, ChevronRight, Copy, Crown, Gift, Images, LogOut, MoreHorizontal, PenLine, QrCode, Share2, Siren, Sparkles, UserMinus } from "lucide-react";
import { toast } from "sonner";
import BossStage from "@/components/boss/BossStage";
import ClassStatus from "@/components/classroom/ClassStatus";
import { askConfirm } from "@/components/Confirm";
import EmptyState from "@/components/EmptyState";
import InviteSheet, { copyText, shareTeam } from "@/components/InviteSheet";
import QuestCard, { questRank, sortQuestsByDoneLast } from "@/components/QuestCard";
import { QuestHand } from "@/components/QuestDeck";
import LobbyChat from "@/components/LobbyChat";
import Sheet from "@/components/Sheet";
import TitleTag from "@/components/TitleTag";
import UserAvatar from "@/components/UserAvatar";
import { CLASS_INFO, CLASS_KEYS, type CharacterClassKey } from "@/lib/character-class";
import { LEADER_NAMES, type TeamKind } from "@/lib/classroom-rules";
import type { SecretBrief } from "@/lib/secret";
import { outWords } from "@/lib/secret-content";
import { ApiError, fetchJson, useBoss, useLobbies, useQuests, useUser } from "@/lib/swr";
import { timeWords } from "@/lib/time-words";
import { useWide } from "@/lib/use-wide";

type Role = "OWNER" | "ADMIN" | "MEMBER";

interface LobbyDetail {
  id: string;
  name: string;
  /** Null for the students of a class: only its teacher hands it out */
  code: string | null;
  kind: TeamKind;
  school: string | null;
  approvedAt: string | null;
  classroom: { asked: boolean; onTheirWay: number | null } | null;
  secret: SecretBrief | null;
  owner: { id: string; username: string; displayName: string };
  members: {
    xpInLobby: number;
    role: Role;
    mayLead: boolean;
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

const Head = ({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) => (
  <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-3">
    <h2 className="whitespace-nowrap font-display text-2xl font-bold">
      {title} {count != null && <span className="ml-1 font-medium text-muted-foreground tnum">{count}</span>}
    </h2>
    {children}
  </div>
);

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
  const [picked, setPicked] = useState<LobbyDetail["members"][number] | null>(null);

  const lobbyId = params.lobbyId as string;
  const inClass = lobby?.kind === "CLASSROOM";
  const { battle } = useBoss(lobbyId);
  // The same quests again, with what became of them for this person
  const { quests: withStatus, mutate: mutateQuests } = useQuests(lobbyId);
  const wide = useWide();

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
      await Promise.all([load(), mutateQuests()]);
    }
    setGenerating(false);
  }

  async function startEmergency() {
    const text = inClass ? "15 минут үргэлжилнэ. Бүх сурагчийн утсанд мэдэгдэл очно, тиймээс хичээлийн цагаар бүү эхлүүлээрэй." : "15 минут үргэлжилнэ. Бүх гишүүнд мэдэгдэл, имэйл очно.";
    if (!(await askConfirm({ title: "Яаралтай quest эхлүүлэх үү?", text, yes: "Эхлүүлэх", danger: true }))) return;
    setBusy(true);
    if (await send("/api/quests/emergency", "POST", { lobbyId })) {
      toast.success("Яаралтай quest эхэллээ!");
      setTab("quests");
      await Promise.all([load(), mutateQuests()]);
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

  async function setLeader({ user: { id, displayName } }: LobbyDetail["members"][number], leads: boolean) {
    setPicked(null);
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${id}`, "PATCH", { leads })) {
      toast.success(leads ? `${displayName} одоо чамд тусална` : `${displayName} туслахаа больлоо`);
      await load();
    }
    setBusy(false);
  }

  async function removeMember({ user: { id, username, displayName } }: LobbyDetail["members"][number]) {
    setPicked(null);
    const text = `${displayName} ${inClass ? "энэ анги" : "энэ баг"} дахь XP-гээ алдана. Хуучин кодоороо дахин орж чадахгүй. Буцааж урих бол @${username} гэж бичээрэй.`;
    if (!(await askConfirm({ title: inClass ? "Ангиас хасах уу?" : "Багаас хасах уу?", text, yes: "Хасах", danger: true }))) return;
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${id}`, "DELETE")) {
      toast.success("Хаслаа");
      await load();
    }
    setBusy(false);
  }

  async function leave(myId: string, closes: boolean) {
    const text = inClass
      ? closes ? "Өөр багш алга. Чамайг гарвал анги хаагдаж, бүх сурагч гарна." : "Энэ анги дахь XP чинь устана."
      : closes ? "Чи сүүлийн гишүүн. Гарвал баг хаагдана." : "Энэ баг дахь XP чинь устана.";
    if (!(await askConfirm({ title: inClass ? "Ангиас гарах уу?" : "Багаас гарах уу?", text, yes: "Гарах", danger: true }))) return;
    setBusy(true);
    if (await send(`/api/lobbies/${lobbyId}/members/${myId}`, "DELETE")) {
      toast.success(inClass ? "Ангиас гарлаа" : "Багаас гарлаа");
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
        <div className="mx-auto max-w-xl px-4 py-5 lg:max-w-none lg:px-8">
          <EmptyState title={error} text="Баг хаагдсан, эсвэл чи гишүүн нь биш байж магадгүй.">
            <Link href="/lobbies" className="btn-game">Миний баг</Link>
            <button onClick={load} className="btn-game-outline">Дахин оролдох</button>
          </EmptyState>
        </div>
      </>
    );
  }

  if (!lobby) {
    return (
      <>
        <TopBar title="Баг" showBack />
        <div className="skeleton-shimmer h-[30rem] lg:mx-8 lg:h-[26rem] lg:rounded-[2rem]" />
      </>
    );
  }

  const time = timeWords(battle?.minutes ?? 0);
  const { secret } = lobby;
  const me = lobby.members.find((m) => m.user.id === user?.id);
  const canManage = me?.role === "OWNER" || me?.role === "ADMIN";
  const canKick = (m: LobbyDetail["members"][number]) =>
    m.user.id !== user?.id &&
    m.role !== "OWNER" &&
    (me?.role === "OWNER" || (me?.role === "ADMIN" && m.role === "MEMBER"));
  // Forty classmates who did not choose each other get no chat, and their teacher asks for more quests
  const closes = inClass ? me?.role === "OWNER" && !lobby.members.some((m) => m.role === "ADMIN") : lobby.members.length === 1;
  const mayAsk = !inClass || canManage;
  const team = lobby.code ? { ...lobby, code: lobby.code } : null;

  const all = sortQuestsByDoneLast(withStatus.length > 0 ? withStatus : lobby.quests).map((q) => ({ ...q, lobby: undefined }));

  const tabs = [
    { key: "quests" as const, label: "Quest", count: all.length },
    ...(inClass ? [] : [{ key: "chat" as const, label: "Чат", count: null }]),
    { key: "members" as const, label: inClass ? "Анги" : "Гишүүд", count: lobby.members.length },
    { key: "trivia" as const, label: "Асуулт", count: null },
  ];

  const invite = (
    <>
      {team && (
        <>
          <div className="flex items-stretch gap-2.5">
            <button onClick={() => copyText(team.code, "Код хуулагдлаа!")} aria-label={`Код ${team.code}, хуулах`} className="press flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl bg-secondary px-4 py-2.5">
              <span className="text-left">
                <span className="block text-xs text-muted-foreground">{inClass ? "Ангийн код" : "Багийн код"}</span>
                <span className="block font-mono text-xl font-bold tracking-[0.18em]">{team.code}</span>
              </span>
              <Copy size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
            <button onClick={() => shareTeam(team, user?.id)} aria-label="Урих холбоос илгээх" className="btn-game flex w-14 items-center justify-center !px-0">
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

          <InviteSheet open={showInvite} onClose={() => setShowInvite(false)} team={team} canManage={canManage} onChange={load} />
        </>
      )}

      {lobby.classroom && (
        <div className={team ? "mt-4" : ""}>
          <ClassStatus lobby={{ ...lobby, classroom: lobby.classroom }} leads={canManage} onChange={load} />
        </div>
      )}

      {battle && battle.hits > 0 && (
        <Link href={`/recap?team=${lobbyId}`} className="press mt-2.5 flex min-h-[3.25rem] items-center gap-3 rounded-2xl bg-secondary px-4 py-2">
          <Images size={21} className="flex-shrink-0 text-neon-pink" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
            {time.value} {time.unit} утасгүй, {battle.hits} quest
          </span>
          <span className="inline-flex items-center gap-0.5 text-sm font-bold text-volt">Story карт <ChevronRight size={17} aria-hidden="true" /></span>
        </Link>
      )}

      <Link href={`/secret?team=${lobbyId}`} className="press mt-2.5 flex min-h-[3.25rem] items-center gap-3 rounded-2xl bg-secondary px-4 py-2">
        <Gift size={21} className="flex-shrink-0 text-neon-gold" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
          {!secret ? "Нэрээ нуугаад сайн зүйл хий" : secret.stage === "joining" ? `${secret.count} хүн нэгдсэн` : secret.stage === "out" ? "Нууц задарлаа!" : `Нууц ${outWords(secret.day, secret.left)} задарна`}
        </span>
        <span className="inline-flex flex-shrink-0 items-center gap-0.5 text-sm font-bold text-volt">Нууц найз <ChevronRight size={17} aria-hidden="true" /></span>
      </Link>
    </>
  );

  const role = me && (
    <div>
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
  );

  const people = (
    <>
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
                <span className="text-xs font-semibold text-neon-gold">{LEADER_NAMES[lobby.kind][m.role]}</span>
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
              onClick={() => setPicked(m)}
              disabled={busy}
              aria-label={`${m.user.displayName}: туслах болгох, хасах`}
              className="-mr-2 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <MoreHorizontal size={19} aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
    </>
  );

  const bye = me && (
    <button
      onClick={() => leave(me.user.id, closes)}
      disabled={busy}
      className="flex min-h-12 w-full items-center justify-center gap-2 text-sm font-semibold text-muted-foreground hover:text-destructive disabled:opacity-50"
    >
      <LogOut size={17} aria-hidden="true" /> {inClass ? "Ангиас гарах" : "Багаас гарах"}
    </button>
  );

  const trivia = (
    <>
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
    </>
  );

  const nothing = mayAsk ? "Идэвхтэй quest алга. Шинийг гаргаад үз." : "Одоогоор quest алга. Маргааш өглөө 7 цагт шинэ нь ирнэ.";
  const ask = (button: string) => (
    <>
      <button onClick={generateQuests} disabled={generating} className={`btn-game inline-flex items-center justify-center gap-2 ${button}`}>
        <Sparkles size={18} aria-hidden="true" /> {generating ? "Зохиож байна..." : "Шинэ quest"}
      </button>
      {canManage && (
        <button onClick={startEmergency} disabled={busy} className={`btn-game btn-pink inline-flex items-center justify-center gap-2 ${button}`}>
          <Siren size={18} aria-hidden="true" /> Яаралтай
        </button>
      )}
    </>
  );
  const askNote = canManage && <p className="text-center text-[13px] text-muted-foreground lg:text-left">Яаралтай quest 15 минут үргэлжилнэ, өдөрт 3 удаа.</p>;

  return (
    <>
      <div className="relative">
        <TopBar overlay title={lobby.name} showBack />
        <BossStage lobbyId={lobbyId} />
      </div>

      {wide ? (
        // A computer has room for everything at once: the quests and the people, and the chat beside them
        <AnimatedList className="grid grid-cols-[minmax(0,1fr)_18rem] items-start gap-8 px-8 py-8 xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-12">
          <div className="@container space-y-10">
            <AnimatedItem>
              <Head title="Quest" count={all.length}>{mayAsk && <span className="flex gap-3">{ask("!px-5 !py-2.5")}</span>}</Head>
              {all.length === 0 && <p className="rounded-3xl border-2 border-dashed border-border px-6 py-10 text-center text-muted-foreground">{nothing}</p>}
              <QuestHand quests={all.filter((q) => questRank(q) === 0 && !q._count?.submissions)} />
              <div className="mt-4 grid gap-2.5 @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2">
                {all.filter((q) => questRank(q) > 0 || q._count?.submissions > 0).map((q) => <QuestCard key={q.id} quest={q} />)}
              </div>
              {askNote && <div className="mt-3">{askNote}</div>}
            </AnimatedItem>
            <AnimatedItem>
              <Head title={inClass ? "Анги" : "Гишүүд"} count={lobby.members.length} />
              <div className="grid gap-2.5 @2xl:grid-cols-2">{people}</div>
              <div className="mt-8">{role}</div>
            </AnimatedItem>
            <AnimatedItem>
              <Head title="Асуулт" />
              <div className="grid gap-2.5 @2xl:grid-cols-2">{trivia}</div>
            </AnimatedItem>
            {bye}
          </div>
          <div className="sticky top-[5.5rem] space-y-4">
            <AnimatedItem>{invite}</AnimatedItem>
            {!inClass && <AnimatedItem><LobbyChat lobbyId={lobby.id} canManage={canManage} className={`min-h-[22rem] ${battle?.hits ? "h-[calc(100dvh-20.4rem)]" : "h-[calc(100dvh-16.5rem)]"}`} /></AnimatedItem>}
          </div>
        </AnimatedList>
      ) : (
        <AnimatedList className="px-4 py-5 space-y-5 max-w-2xl mx-auto">
          {/* Invite Code */}
          <AnimatedItem>{invite}</AnimatedItem>

          {/* Tabs */}
          <AnimatedItem>
            <div role="tablist" className={`scroll-mt-20 grid gap-1 rounded-2xl bg-secondary p-1 ${inClass ? "grid-cols-3" : "grid-cols-4"}`}>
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
                {role && <div className="pb-3">{role}</div>}
                {people}
                {bye}
              </div>
            )}

            {tab === "chat" && <LobbyChat lobbyId={lobby.id} canManage={canManage} />}

            {tab === "quests" && (
              <div className="space-y-2.5">
                {all.length === 0 && <p className="py-4 text-center text-[15px] text-muted-foreground">{nothing}</p>}
                {all.map((q) => <QuestCard key={q.id} quest={q} />)}
                {mayAsk && <div className="flex gap-3 pt-2">{ask("flex-1")}</div>}
                {askNote}
              </div>
            )}

            {tab === "trivia" && <div className="space-y-2.5">{trivia}</div>}
          </AnimatedItem>
        </AnimatedList>
      )}

      <Sheet open={!!picked} onClose={() => setPicked(null)} title={picked?.user.displayName ?? ""}>
        {picked && (
          <ul>
            {(picked.mayLead || picked.role === "ADMIN") && me?.role === "OWNER" && (
              <li className="border-b border-border">
                <button onClick={() => setLeader(picked, picked.role !== "ADMIN")} className="flex min-h-14 w-full items-center gap-3.5 text-left font-semibold">
                  <Crown size={21} className="text-neon-gold" aria-hidden="true" />
                  {picked.role === "ADMIN" ? `${LEADER_NAMES[lobby.kind].ADMIN} байхыг нь болиулах` : `${LEADER_NAMES[lobby.kind].ADMIN} болгох`}
                </button>
              </li>
            )}
            <li>
              <button onClick={() => removeMember(picked)} className="flex min-h-14 w-full items-center gap-3.5 text-left font-semibold text-neon-red">
                <UserMinus size={21} aria-hidden="true" /> {inClass ? "Ангиас хасах" : "Багаас хасах"}
              </button>
            </li>
          </ul>
        )}
      </Sheet>
    </>
  );
}
