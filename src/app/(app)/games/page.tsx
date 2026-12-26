"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import { ChevronRight, Coins } from "lucide-react";
import PeopleToMeet from "@/components/People";
import { SkeletonList } from "@/components/Skeleton";
import { GAMES, GameIcon, type GameType } from "@/components/games/GameIcon";
import UserAvatar from "@/components/UserAvatar";
import { MAX_BET, MIN_BET } from "@/lib/games-engine";
import { fetchJson, useUser } from "@/lib/swr";

interface Friend {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  coins: number;
}

interface Challenge {
  id: string;
  gameType: GameType;
  betAmount: number;
  hostId: string;
  guestId: string;
  status: string;
  createdAt: string;
  host: { id: string; username: string; displayName: string; avatarUrl: string | null };
  guest: { id: string; username: string; displayName: string; avatarUrl: string | null };
}

interface Match extends Challenge {
  winnerId: string | null;
  isDraw: boolean;
}

export default function GamesHubPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectUsername = searchParams.get("opponent");
  const { user } = useUser();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [gameType, setGameType] = useState<GameType>("RPS");
  const [bet, setBet] = useState(20);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [fr, gm] = await Promise.all([
        fetchJson("/api/friendships?status=ACCEPTED"),
        fetchJson("/api/games"),
      ]);
      const myId = user?.id;
      const list: Friend[] = (fr.friendships || []).map((f: any) =>
        f.requester.id === myId ? f.addressee : f.requester
      );
      setFriends(list);
      const all: Match[] = gm.matches || [];
      setChallenges(all.filter((m) => m.status === "PENDING"));
      setMatches(all.filter((m) => m.status !== "PENDING"));
      if (preselectUsername) {
        const f = list.find((x) => x.username === preselectUsername);
        if (f) setSelectedFriend(f);
      }
    } catch {
      toast.error("Уншиж чадсангүй. Дахин оролдоно уу");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.id) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function sendChallenge() {
    if (!selectedFriend) {
      toast.error("Найзаа сонгоно уу");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/games/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opponentId: selectedFriend.id,
          gameType,
          betAmount: stake,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Алдаа гарлаа");
        return;
      }
      toast.success("Дуудлага явлаа");
      setSelectedFriend(null);
      load();
    } finally {
      setBusy(false);
    }
  }

  async function respond(matchId: string, action: "ACCEPT" | "DECLINE") {
    setBusy(true);
    try {
      const res = await fetch(`/api/games/challenges/${matchId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Алдаа гарлаа");
        return;
      }
      if (action === "ACCEPT") {
        router.push(`/games/${matchId}`);
        return;
      }
      load();
    } finally {
      setBusy(false);
    }
  }

  async function cancel(matchId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/games/challenges/${matchId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Алдаа гарлаа");
        return;
      }
      load();
    } finally {
      setBusy(false);
    }
  }

  const activeMatches = matches.filter((m) => m.status === "ACTIVE");
  const recentMatches = matches.filter((m) => m.status === "COMPLETED").slice(0, 5);

  const coins = user?.coins ?? 0;
  const maxBet = Math.min(MAX_BET[gameType], Math.max(MIN_BET, coins));
  const stake = Math.min(bet, maxBet);

  return (
    <>
      <TopBar
        showBack
        title="Тоглоом"
        rightAction={
          <span className="inline-flex items-center gap-1.5 px-2 font-display text-[15px] font-bold text-neon-gold">
            <Coins size={18} aria-hidden="true" /> <span className="tnum">{coins.toLocaleString("en-US")}</span>
          </span>
        }
      />

      <div className="mx-auto max-w-xl space-y-9 px-4 py-5 lg:max-w-none lg:px-8">
        {/* Incoming + outgoing challenges */}
        {challenges.length > 0 && (
          <section>
            <h2 className="mb-1 font-display text-xl font-bold">Дуудлага</h2>
            <ul>
              {challenges.map((c) => {
                const incoming = c.guestId === user?.id;
                const other = incoming ? c.host : c.guest;
                return (
                  <li key={c.id} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
                    <UserAvatar user={other} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold leading-tight">{other.displayName}</span>
                      <Stake match={c} />
                    </span>
                    {incoming ? (
                      <span className="flex gap-2">
                        <button onClick={() => respond(c.id, "DECLINE")} disabled={busy} className="press min-h-11 rounded-xl bg-secondary px-3.5 text-sm font-semibold">Үгүй</button>
                        <button onClick={() => respond(c.id, "ACCEPT")} disabled={busy} className="press min-h-11 rounded-xl bg-volt px-4 text-sm font-bold text-ink">Тоглоё</button>
                      </span>
                    ) : (
                      <button onClick={() => cancel(c.id)} disabled={busy} className="press min-h-11 rounded-xl bg-secondary px-3.5 text-sm font-semibold">Цуцлах</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Matches being played: the way back into a game after leaving its page */}
        {activeMatches.length > 0 && (
          <section>
            <h2 className="mb-1 font-display text-xl font-bold">Явагдаж буй</h2>
            <ul>{activeMatches.map((m) => <MatchRow key={m.id} match={m} myId={user?.id} />)}</ul>
            <p className="mt-2 text-[13px] text-muted-foreground">24 цаг нүүхгүй бол ялагдана. Хэн ч эхлээгүй тоглолтын coin хоёуланд буцна.</p>
          </section>
        )}

        {/* Create challenge */}
        <section>
          <h2 className="font-display text-xl font-bold">Найзаа дууд</h2>
          <div className="mt-4 grid grid-cols-3 gap-2 lg:gap-4" role="group" aria-label="Тоглоом">
            {(Object.keys(GAMES) as GameType[]).map((g) => (
              <button
                key={g}
                onClick={() => setGameType(g)}
                aria-pressed={gameType === g}
                className={`press flex h-32 flex-col justify-between rounded-2xl p-3 text-left transition-opacity lg:h-44 lg:rounded-3xl lg:p-5 ${GAMES[g].cls} ${gameType === g ? "" : "opacity-45 hover:opacity-75"}`}
              >
                <GameIcon type={g} className="size-[38px] lg:size-14" />
                <span className="text-[15px] font-bold leading-tight lg:text-xl">{GAMES[g].mn}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 leading-snug text-muted-foreground">
            {GAMES[gameType].rule}
            {maxBet > 0 && " Ялсан нь хоёр дэнчинг авна."}
          </p>

          <h3 className="mb-2 mt-6 font-bold">Хэнтэй?</h3>
          {loading ? (
            <SkeletonList count={1} />
          ) : friends.length === 0 ? (
            <p className="text-muted-foreground">
              Найз болсон хүнээ шууд дуудна. Доороос сонгох юм уу{" "}
              <Link href="/users" className="font-semibold text-volt">нэрээр нь хай</Link>.
            </p>
          ) : (
            <ul className="hide-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
              {friends.map((f) => {
                const on = selectedFriend?.id === f.id;
                return (
                  <li key={f.id}>
                    <button
                      onClick={() => setSelectedFriend(on ? null : f)}
                      aria-pressed={on}
                      className={`press flex w-[5.5rem] flex-col items-center gap-1.5 rounded-2xl border-2 px-1 py-3 ${on ? "border-volt bg-secondary" : "border-transparent"}`}
                    >
                      <UserAvatar user={f} size={52} linkToProfile={false} />
                      <span className="w-full truncate text-center text-sm font-semibold">{f.displayName}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {friends.length > 0 && (
            <>
              {maxBet > 0 ? (
                <label className="mt-5 block">
                  <span className="flex items-baseline justify-between">
                    <span className="font-bold">Дэнчин</span>
                    <span className="inline-flex items-center gap-1.5 font-display text-2xl font-bold text-neon-gold tnum">
                      <Coins size={21} aria-hidden="true" /> {stake}
                    </span>
                  </span>
                  <input type="range" min={MIN_BET} max={maxBet} step={5} value={stake} onChange={(e) => setBet(Number(e.target.value))} className="mt-2 h-11 w-full" />
                </label>
              ) : (
                <p className="mt-5 text-muted-foreground">Зоос бол зөвхөн аз. Тийм болохоор дэнчингүй тоглоно.</p>
              )}

              <button onClick={sendChallenge} disabled={!selectedFriend || busy || coins < stake} className="btn-game mt-3 w-full !py-4 text-base">
                {coins < stake ? "Coin хүрэхгүй байна" : selectedFriend ? `${selectedFriend.displayName}, тоглоё!` : "Эхлээд найзаа сонго"}
              </button>
            </>
          )}
        </section>

        {!loading && friends.length === 0 && <PeopleToMeet limit={8} />}

        {recentMatches.length > 0 && (
          <section>
            <h2 className="mb-1 font-display text-xl font-bold">Сүүлийн тоглолт</h2>
            <ul>{recentMatches.map((m) => <MatchRow key={m.id} match={m} myId={user?.id} />)}</ul>
          </section>
        )}
      </div>
    </>
  );
}

function Stake({ match }: { match: Challenge }) {
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
      <GameIcon type={match.gameType} size={15} /> <span className="truncate">{GAMES[match.gameType].mn}</span>
      {match.betAmount > 0 && <><Coins size={14} className="ml-1 text-neon-gold" aria-hidden="true" /> <span className="tnum">{match.betAmount}</span></>}
    </span>
  );
}

function MatchRow({ match, myId }: { match: Match; myId?: string }) {
  const other = match.guestId === myId ? match.host : match.guest;
  const result = match.isDraw
    ? { text: "Тэнцсэн", cls: "text-muted-foreground" }
    : match.winnerId === myId
      ? { text: match.betAmount ? `+${match.betAmount}` : "Яллаа", cls: "text-neon-green" }
      : { text: match.betAmount ? `-${match.betAmount}` : "Ялагдлаа", cls: "text-neon-red" };

  return (
    <li className="border-b border-border last:border-0">
      <Link href={`/games/${match.id}`} className="flex items-center gap-3 py-3">
        <UserAvatar user={other} size={44} linkToProfile={false} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold leading-tight">{other.displayName}</span>
          <Stake match={match} />
        </span>
        {match.status === "ACTIVE" ? (
          <span className="inline-flex items-center gap-0.5 text-sm font-bold text-volt">Тоглох <ChevronRight size={18} aria-hidden="true" /></span>
        ) : (
          <span className={`font-display font-bold tnum ${result.cls}`}>{result.text}</span>
        )}
      </Link>
    </li>
  );
}
