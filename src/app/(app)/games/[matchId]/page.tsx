"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bird, Coins, Crown, Hand, HandFist, Handshake, Hourglass, Scissors, type LucideIcon } from "lucide-react";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import { ApiError, fetchJson, useUser } from "@/lib/swr";
import { GAMES, type GameType } from "@/components/games/GameIcon";
import { useWide } from "@/lib/use-wide";
import { buzz } from "@/lib/haptics";
import { getPusherClient, isLive, userChannelName } from "@/lib/pusher-client";

interface MatchInfo {
  id: string;
  gameType: GameType;
  status: string;
  hostId: string;
  guestId: string;
  betAmount: number;
  winnerId: string | null;
  isDraw: boolean;
  state: GameState | null;
  host: { id: string; username: string; displayName: string; avatarUrl: string | null };
  guest: { id: string; username: string; displayName: string; avatarUrl: string | null };
}

type RPSMove = "ROCK" | "PAPER" | "SCISSORS";
type Side = "HEADS" | "TAILS";

interface RPSState {
  type: "RPS";
  moves: Record<string, RPSMove | "HIDDEN">;
  done: boolean;
  winnerId: string | null;
  draw: boolean;
}
interface TTTState {
  type: "TTT";
  board: (null | "X" | "O")[];
  turn: string;
  done: boolean;
  winnerId: string | null;
  draw: boolean;
}
interface CoinFlipState {
  type: "COIN_FLIP";
  hostPick: Side | null;
  result: Side | null;
  done: boolean;
  winnerId: string | null;
  draw: boolean;
}
type GameState = RPSState | TTTState | CoinFlipState;

export default function MatchPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = params.matchId as string;
  const { user, mutate: mutateUser } = useUser();

  const [match, setMatch] = useState<MatchInfo | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [endInfo, setEndInfo] = useState<{
    winnerId: string | null;
    draw: boolean;
    payout: number;
  } | null>(null);
  // Bumped by every live event and move. The board from a slower reload that started earlier is then ignored.
  const freshness = useRef(0);

  const finish = useCallback(
    (info: { state: GameState; winnerId: string | null; draw: boolean; payout: number }) => {
      freshness.current++;
      setState(info.state);
      setEndInfo({ winnerId: info.winnerId, draw: info.draw, payout: info.payout });
      mutateUser();
    },
    [mutateUser],
  );

  // Load match metadata + (redacted) state
  const load = useCallback(async () => {
    const startedAt = freshness.current;
    try {
      const d = await fetchJson(`/api/games/${matchId}`);
      setMatch(d.match);
      if (freshness.current === startedAt && d.match.state) setState(d.match.state);
    } catch (e) {
      // A dropped connection is retried by the timer below
      if (!(e instanceof ApiError)) return;
      toast.error(e.message);
      router.push("/games");
    }
  }, [matchId, router]);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime can miss events (sleeping phone, no Pusher), so check the server now and then
  const status = match?.status;
  useEffect(() => {
    if (endInfo || (status !== "PENDING" && status !== "ACTIVE")) return;
    let ticks = 0;
    const id = setInterval(() => {
      if (++ticks % (isLive() ? 8 : 1) === 0) load();
    }, 4_000);
    return () => clearInterval(id);
  }, [status, endInfo, load]);

  // Subscribe to the match channel for live updates
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const client = getPusherClient();
    if (!client) return; // the timer above keeps the page up to date

    // RealtimeProvider already opened a subscription to the user channel.
    // We just attach extra bindings for this match.
    const channel = client.subscribe(userChannelName(userId));

    const onState = (s: GameState & { matchId?: string }) => {
      // Only consume events for this match
      if (s.matchId && s.matchId !== matchId) return;
      freshness.current++;
      setState(s);
    };
    const onEnd = (info: {
      matchId?: string;
      state: GameState;
      winnerId: string | null;
      draw: boolean;
      payout: number;
    }) => {
      if (info.matchId && info.matchId !== matchId) return;
      finish(info);
    };
    // The opponent accepted or declined
    const onChanged = (info: { matchId?: string }) => {
      if (info.matchId === matchId) load();
    };

    channel.bind("match:state", onState);
    channel.bind("match:end", onEnd);
    channel.bind("match:changed", onChanged);

    return () => {
      channel.unbind("match:state", onState);
      channel.unbind("match:end", onEnd);
      channel.unbind("match:changed", onChanged);
    };
  }, [userId, matchId, finish, load]);

  async function sendMove(move: RPSMove | number | Side) {
    if (busy) return;
    buzz();
    setBusy(true);
    try {
      const res = await fetch(`/api/games/${matchId}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ move }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(d.error || "Алдаа гарлаа");
        load();
        return;
      }
      if (d.done) {
        finish(d.result);
      } else {
        freshness.current++;
        setState(d.state);
      }
    } catch {
      toast.error("Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  if (!match || !user) {
    return (
      <>
        <TopBar showBack title="Тоглоом" />
        <div className="skeleton-shimmer mx-4 mt-6 h-72 rounded-3xl lg:mx-8 lg:mt-0 lg:h-[36rem] lg:rounded-[2rem]" />
      </>
    );
  }

  const isHost = user.id === match.hostId;
  const me = isHost ? match.host : match.guest;
  const opp = isHost ? match.guest : match.host;
  const title = GAMES[match.gameType].mn;

  if (match.status === "PENDING") {
    return (
      <>
        <TopBar showBack title={title} />
        <Stage me={me} opp={opp} bet={match.betAmount}>
          <div className="py-4 text-center">
            <motion.div animate={{ rotate: [0, 0, 180, 180] }} transition={{ duration: 2.4, repeat: Infinity, times: [0, 0.4, 0.6, 1] }} className="inline-block text-neon-gold">
              <Hourglass strokeWidth={1.7} className="size-14 lg:size-20" aria-hidden="true" />
            </motion.div>
            <p className="mt-5 font-display text-xl font-bold lg:text-2xl">{opp.displayName} хариулах болоогүй байна</p>
            <p className="mt-2 text-muted-foreground">Зөвшөөрмөгц тоглоом энд шууд эхэлнэ.</p>
          </div>
        </Stage>
      </>
    );
  }

  const closed = !endInfo && (match.status === "COMPLETED" || match.status === "CANCELLED");
  const result = endInfo ?? { winnerId: match.winnerId, draw: match.isDraw, payout: match.betAmount * 2 };
  const over = closed || !!endInfo;

  return (
    <>
      <TopBar showBack title={title} />

      <Stage me={me} opp={opp} bet={match.betAmount} loserId={!over || result.draw || !result.winnerId ? null : result.winnerId === me.id ? opp.id : me.id}>
        {over ? (
          <EndCard
            result={result}
            cancelled={!endInfo && match.status === "CANCELLED"}
            state={state}
            myId={user.id}
            oppId={opp.id}
            betAmount={match.betAmount}
            onBack={() => router.push("/games")}
          />
        ) : !state ? (
          <div className="skeleton-shimmer h-60 rounded-3xl" />
        ) : state.type === "RPS" ? (
          <RPSBoard state={state} myId={user.id} oppName={opp.displayName} busy={busy} onMove={(m) => sendMove(m)} />
        ) : state.type === "TTT" ? (
          <TTTBoard state={state} myId={user.id} hostId={match.hostId} oppName={opp.displayName} busy={busy} onMove={(c) => sendMove(c)} />
        ) : (
          <CoinFlipBoard state={state} isHost={isHost} oppName={opp.displayName} busy={busy} onPick={(s) => sendMove(s)} />
        )}
      </Stage>
    </>
  );
}

const HANDS: Record<RPSMove, { icon: LucideIcon; mn: string }> = {
  ROCK: { icon: HandFist, mn: "Чулуу" },
  PAPER: { icon: Hand, mn: "Даавуу" },
  SCISSORS: { icon: Scissors, mn: "Хайч" },
};

function Player({ user, name, lost, className }: { user: MatchInfo["host"]; name: string; lost: boolean; className: string }) {
  const wide = useWide();
  return (
    <div className={`w-28 text-center transition-opacity duration-500 lg:row-span-2 lg:row-start-1 lg:w-full ${lost ? "opacity-45" : ""} ${className}`}>
      <div className="flex justify-center">
        <UserAvatar user={user} size={wide ? 132 : 68} linkToProfile={false} />
      </div>
      <div className="mt-2 truncate font-bold lg:mt-4 lg:font-display lg:text-xl">{name}</div>
    </div>
  );
}

/** Two people and what is between them. On a wide screen they sit at the two sides of the board. */
function Stage({ me, opp, bet, loserId = null, children }: { me: MatchInfo["host"]; opp: MatchInfo["host"]; bet: number; loserId?: string | null; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-6 lg:mx-8 lg:grid lg:min-h-[min(40rem,calc(100dvh-8rem))] lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)_minmax(0,1fr)] lg:content-center lg:items-center lg:gap-x-6 lg:rounded-[2rem] lg:border lg:border-border lg:bg-card lg:bg-[radial-gradient(38%_75%_at_0%_50%,color-mix(in_oklab,var(--color-volt)_16%,transparent),transparent),radial-gradient(38%_75%_at_100%_50%,color-mix(in_oklab,var(--color-neon-pink)_18%,transparent),transparent)] lg:px-6 lg:py-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)_minmax(0,1fr)] xl:gap-x-8 xl:px-8">
      <div className="flex items-center justify-between gap-3 lg:contents">
        <Player user={me} name="Чи" lost={loserId === me.id} className="lg:col-start-1" />
        {bet > 0 && (
          <span className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 font-display text-lg font-bold text-neon-gold tnum lg:col-start-2 lg:row-start-1 lg:justify-self-center lg:text-2xl">
            <Coins size={19} aria-hidden="true" /> {bet * 2}
          </span>
        )}
        <Player user={opp} name={opp.displayName} lost={loserId === opp.id} className="lg:col-start-3" />
      </div>
      <div className="mt-8 lg:col-start-2 lg:row-start-2">{children}</div>
    </div>
  );
}

/** Both hands shake three times and open. The coin spins and lands. Then the result. */
function Reveal({ state, myId, oppId }: { state: GameState | null; myId: string; oppId: string }) {
  const reduced = useReducedMotion();
  if (state?.type === "RPS") {
    const mine = state.moves[myId];
    const theirs = state.moves[oppId];
    if (!mine || !theirs || mine === "HIDDEN" || theirs === "HIDDEN") return null;
    return (
      <div className="flex items-center justify-center gap-10">
        {[mine, theirs].map((move, i) => {
          const Icon = HANDS[move].icon;
          return (
            <motion.div
              key={i}
              initial={reduced ? false : { x: i ? 70 : -70, opacity: 0 }}
              animate={reduced ? {} : { x: 0, opacity: 1, y: [0, -26, 0, -26, 0] }}
              transition={{ duration: 0.8, ease: "easeInOut" }}
              className="text-center"
            >
              <Icon size={92} strokeWidth={1.5} className={i ? "text-neon-pink" : "text-volt"} aria-hidden="true" />
              <span className="mt-1 block font-semibold">{HANDS[move].mn}</span>
            </motion.div>
          );
        })}
      </div>
    );
  }
  if (state?.type === "COIN_FLIP" && state.result) {
    return (
      <div className="flex flex-col items-center" style={{ perspective: 700 }}>
        <motion.div initial={reduced ? false : { rotateX: 1800, y: -120 }} animate={{ rotateX: 0, y: 0 }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}>
          <CoinFace side={state.result} size={128} />
        </motion.div>
        <span className="mt-3 font-semibold">{state.result === "HEADS" ? "Сүлд" : "Тоо"}</span>
      </div>
    );
  }
  return null;
}

function CoinFace({ side, size }: { side: Side; size: number }) {
  const Icon = side === "HEADS" ? Crown : Bird;
  return (
    <span className="flex items-center justify-center rounded-full border-[6px] border-[#B98300] bg-neon-gold text-[#4A3300]" style={{ width: size, height: size }}>
      <Icon size={size * 0.46} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

function EndCard({
  result,
  cancelled,
  state,
  myId,
  oppId,
  betAmount,
  onBack,
}: {
  result: { winnerId: string | null; draw: boolean; payout: number };
  cancelled: boolean;
  state: GameState | null;
  myId: string;
  oppId: string;
  betAmount: number;
  onBack: () => void;
}) {
  const won = result.winnerId === myId;
  const reveal = !cancelled && (state?.type === "RPS" || state?.type === "COIN_FLIP");
  return (
    <div className="text-center" role="status">
      {!cancelled && <Reveal state={state} myId={myId} oppId={oppId} />}
      {!cancelled && state?.type === "TTT" && <Grid board={state.board} />}
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 18, delay: reveal ? 1 : 0.1 }}
        className="mt-7"
      >
        <div className={`font-display text-4xl font-black lg:text-6xl ${cancelled || result.draw ? "" : won ? "text-volt" : "text-neon-red"}`}>
          {cancelled ? "Цуцлагдсан" : result.draw ? "Тэнцлээ" : won ? "Яллаа!" : "Ялагдлаа"}
        </div>
        {betAmount > 0 && (
          <div className="mt-2 inline-flex items-center gap-1.5 text-lg font-semibold text-muted-foreground tnum">
            {cancelled || result.draw ? (
              <><Handshake size={21} aria-hidden="true" /> Coin хоёр талд буцлаа</>
            ) : (
              <><Coins size={21} className="text-neon-gold" aria-hidden="true" /> {won ? `+${result.payout - betAmount}` : `-${betAmount}`}</>
            )}
          </div>
        )}
      </motion.div>
      <button onClick={onBack} className="btn-game mt-7 w-full !py-4 text-base lg:w-auto lg:px-10">Дахин дуудах</button>
    </div>
  );
}

function Turn({ children }: { children: React.ReactNode }) {
  return <p className="mb-5 text-center font-display text-xl font-bold lg:mb-7 lg:text-2xl" role="status">{children}</p>;
}

function RPSBoard({ state, myId, oppName, busy, onMove }: { state: RPSState; myId: string; oppName: string; busy: boolean; onMove: (m: RPSMove) => void }) {
  const myMove = state.moves[myId];
  const hasMoved = myMove && myMove !== "HIDDEN";
  return (
    <>
      <Turn>{hasMoved ? `${oppName} сонгож байна` : "Сонго!"}</Turn>
      <div className="grid grid-cols-3 gap-2.5">
        {(Object.keys(HANDS) as RPSMove[]).map((m) => {
          const { icon: Icon, mn } = HANDS[m];
          return (
            <button
              key={m}
              disabled={busy || !!hasMoved}
              onClick={() => onMove(m)}
              aria-pressed={myMove === m}
              className={`press flex h-40 flex-col items-center justify-center gap-3 rounded-3xl font-bold transition lg:h-48 ${myMove === m ? "bg-volt text-ink" : `bg-secondary ${hasMoved ? "" : "hover:bg-volt/20"}`} ${hasMoved && myMove !== m ? "opacity-40" : ""}`}
            >
              <Icon strokeWidth={1.7} className="size-13 lg:size-16" aria-hidden="true" /> {mn}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Grid({ board, disabled, onPick }: { board: TTTState["board"]; disabled?: boolean; onPick?: (i: number) => void }) {
  return (
    <div className="mx-auto grid max-w-[19rem] grid-cols-3 gap-2 lg:max-w-[23rem] lg:gap-2.5">
      {board.map((c, i) => (
        <button
          key={i}
          disabled={!onPick || disabled || c !== null}
          onClick={() => onPick?.(i)}
          aria-label={`${i + 1}-р нүд${c ? `, ${c}` : ", хоосон"}`}
          className="flex aspect-square items-center justify-center rounded-2xl bg-secondary transition-colors enabled:hover:bg-volt/20"
        >
          <AnimatePresence>
            {c && (
              <motion.svg viewBox="0 0 40 40" className={`w-3/5 ${c === "X" ? "text-volt" : "text-neon-pink"}`} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden="true">
                <motion.path
                  d={c === "X" ? "M8 8 L32 32 M32 8 L8 32" : "M20 6 A14 14 0 1 1 19.9 6"}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                />
              </motion.svg>
            )}
          </AnimatePresence>
        </button>
      ))}
    </div>
  );
}

function TTTBoard({
  state,
  myId,
  hostId,
  oppName,
  busy,
  onMove,
}: {
  state: TTTState;
  myId: string;
  hostId: string;
  oppName: string;
  busy: boolean;
  onMove: (cell: number) => void;
}) {
  const myTurn = state.turn === myId;
  return (
    <>
      <Turn>{myTurn ? `Чиний ээлж, чи ${myId === hostId ? "X" : "O"}` : `${oppName} бодож байна`}</Turn>
      <Grid board={state.board} disabled={busy || !myTurn} onPick={onMove} />
    </>
  );
}

function CoinFlipBoard({ state, isHost, oppName, busy, onPick }: { state: CoinFlipState; isHost: boolean; oppName: string; busy: boolean; onPick: (s: Side) => void }) {
  if (!isHost) {
    return (
      <>
        <Turn>{state.hostPick ? "Зоос агаарт байна" : `${oppName} талаа сонгож байна`}</Turn>
        <motion.div className="flex justify-center" animate={{ y: [0, -16, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
          <CoinFace side="HEADS" size={128} />
        </motion.div>
      </>
    );
  }
  return (
    <>
      <Turn>Аль тал нь буух вэ?</Turn>
      <div className="grid grid-cols-2 gap-3">
        {(["HEADS", "TAILS"] as const).map((s) => (
          <button key={s} disabled={busy || state.hostPick !== null} onClick={() => onPick(s)} className="press flex flex-col items-center gap-3 rounded-3xl bg-secondary py-7 font-bold transition-colors enabled:hover:bg-volt/20 disabled:opacity-60 lg:py-10">
            <CoinFace side={s} size={92} /> {s === "HEADS" ? "Сүлд" : "Тоо"}
          </button>
        ))}
      </div>
    </>
  );
}
