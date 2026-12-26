"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import CityScene from "@/components/boss/CityScene";
import { askConfirm } from "@/components/Confirm";
import { shareTeam } from "@/components/InviteSheet";
import type { Act, Part } from "@/components/secret/act";
import GiftBox, { type BoxState } from "@/components/secret/GiftBox";
import SecretGive from "@/components/secret/SecretGive";
import SecretGot from "@/components/secret/SecretGot";
import SecretOut from "@/components/secret/SecretOut";
import { DayPick, HowItWorks } from "@/components/secret/SecretStart";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import type { TeamKind } from "@/lib/classroom-rules";
import { buzz } from "@/lib/haptics";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import type { SecretBrief } from "@/lib/secret";
import { MIN_PLAYERS, OUT_HOUR, outAt, outWords } from "@/lib/secret-content";
import { markSeen, useSeen } from "@/lib/secret-seen";
import { ApiError, fetchJson, useLobbies, useSecret, useUser, type SecretGameView, type SecretView } from "@/lib/swr";

interface Team {
  id: string;
  name: string;
  code: string | null;
  kind: TeamKind;
  secret: SecretBrief | null;
}
type Person = SecretGameView["players"][number];

const celebrate = () => confetti({ particleCount: 90, spread: 85, startVelocity: 34, origin: { y: 0.35 }, colors: ["#FFC83D", "#C8FF3D", "#9B7BFF", "#FF3D8B"], disableForReducedMotion: true });

const BODY = "@container mx-auto max-w-xl space-y-9 px-4 pb-10 pt-5 lg:max-w-none lg:px-8 lg:pt-7";
/** Two columns, where the column of the page is wide enough. On a phone their parts stand in one, in an order of their own. */
const TWO = "flex flex-col gap-9 @2xl:grid @2xl:grid-cols-2 @2xl:items-start @2xl:gap-10";
const COLUMN = "contents @2xl:block @2xl:min-w-0 @2xl:space-y-9";

/** The box on the square of the city, and the words in the sky over it. Whoever is in the box comes out when somebody presses it. Without words it waits for the data. */
function Scene({ box, person, onPress, label, title, children }: { box: BoxState; person?: Person | null; onPress?: () => void; label?: string; title?: string; children?: React.ReactNode }) {
  const art = (
    <GiftBox state={box} className="w-40 min-[360px]:w-44 lg:w-52">
      <AnimatePresence>
        {box === "open" && person && (
          <motion.span key={person.id} className="absolute inset-x-0 top-0 flex justify-center" initial={{ y: 90, scale: 0.3 }} animate={{ y: -34, scale: 1 }} exit={{ y: 90, scale: 0.3 }} transition={{ type: "spring", stiffness: 210, damping: 15, delay: 0.12 }}>
            <UserAvatar user={person} size={104} linkToProfile={false} />
          </motion.span>
        )}
      </AnimatePresence>
    </GiftBox>
  );
  return (
    <CityScene tree="phone" wordsLeft moon={false} className="flex h-[27rem] flex-col items-center justify-between px-6 pb-5 pt-[4.4rem] text-center lg:mx-8 lg:h-[21rem] lg:flex-row lg:items-end lg:rounded-[2rem] lg:px-14 lg:pb-10 lg:pt-0 lg:text-left">
      <div className="[text-shadow:0_2px_12px_rgba(0,0,0,.65)] lg:max-w-md lg:flex-1 lg:self-center" aria-live="polite">
        {title && <h2 className="font-display text-[1.7rem] font-extrabold leading-[1.1] [overflow-wrap:anywhere] [text-wrap:balance] lg:text-4xl">{title}</h2>}
        {children && <p className="mx-auto mt-2 max-w-sm text-[15px] font-medium leading-snug [text-wrap:balance] lg:mx-0 lg:text-lg">{children}</p>}
      </div>
      {onPress ? <button onClick={onPress} aria-label={label} className="press flex-shrink-0">{art}</button> : art}
    </CityScene>
  );
}

const why = (e: unknown) => (e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");

/** The answer did not come, so the box stays shut */
const Failed = ({ error, retry, children }: { error: unknown; retry: () => void; children?: React.ReactNode }) => (
  <>
    <Scene box="shut" title="Хайрцаг нээгдсэнгүй">{why(error)}</Scene>
    <div className={BODY}>
      {children}
      <button onClick={retry} className="btn-game w-full !py-4 text-base lg:w-auto lg:!px-10">Дахин оролдох</button>
    </div>
  </>
);

const Invitation = () => <Scene box="peek" title="Хэн нэгний нууц найз болоорой">Чимээгүйхэн сайн зүйл хий. Хэн байсныг чинь сүүлд нь л мэднэ.</Scene>;

function JoiningScene({ game, mayPlay }: { game: SecretGameView } & Pick<SecretView, "mayPlay">) {
  const out = `Нууц ${outWords(game.day, game.left)} задарна.`;
  const count = game.players.length;
  if (count === 0) return <Scene box="peek" title="Нууц найз эхэллээ">{out}</Scene>;
  if (game.playing || !mayPlay) return <Scene box="peek" title={`${count} хүн нэгдсэн`}>{out}</Scene>;
  return <Scene box="peek" title="Чи ч бас нэгдэх үү?">{count} хүн нэгдсэн. {out}</Scene>;
}

/** What the scene says about a game that runs, and the box with the person they care for. It is shut again at every visit. */
function RunningScene({ game }: { game: SecretGameView }) {
  const [open, setOpen] = useState(false);
  const out = `Нууц ${outWords(game.day, game.left)} задарна.`;
  if (!game.playing) return <Scene box="peek" title={`${game.players.length} хүн нууц найзтай боллоо`}>{out}</Scene>;
  if (!game.give) return <Scene box="shut" title="Хайрцаг чинь хоосон байна">Найз чинь тоглоомоос гарчээ. Гэхдээ сайн зүйлийг хэнд ч хийж болно. {out}</Scene>;
  return (
    <Scene
      box={open ? "open" : "peek"}
      person={game.give.to}
      onPress={() => {
        buzz(open ? 12 : [12, 60, 24]);
        setOpen(!open);
      }}
      label={open ? "Хайрцгийг хаах" : "Чи хэний нууц найз вэ? Хайрцгийг нээх"}
      title={open ? game.give.to.displayName : "Чиний найз энд нуугдсан"}
    >
      {open ? "Чи энэ хүний нууц найз. Хэнд ч бүү хэлээрэй!" : <>Дэлгэцийг чинь хэн ч харахгүй байвал хайрцгаа дараарай. {out}</>}
    </Scene>
  );
}

/** The evening on which it all comes out. The box is opened once, and then it stays open. */
function OutScene({ game, waits, onOpen }: { game: SecretGameView; waits: boolean; onOpen: () => void }) {
  const { got } = game;
  if (!got) return <Scene box="open" title="Нууц задарлаа!">Хэн хэнийх байсныг доороос хараарай.</Scene>;
  if (!got.from) return <Scene box="open" title="Нууц задарлаа!">Чиний нууц найз тоглоомоос гарсан байна. Хэн хэнийх байсныг доороос хараарай.</Scene>;
  const guess = game.players.find((p) => p.id === got.guessId);
  if (waits) {
    return (
      <Scene box="peek" onPress={onOpen} label="Нууц найз хэн байсныг харах" title="Чиний нууц найз хэн байсан бэ?">
        {guess ? `Чиний таамаг: ${guess.displayName}. ` : ""}Тэр гарч ирэхийг тэсэн ядан хүлээж байна.
      </Scene>
    );
  }
  return (
    <Scene box="open" person={got.from} title={got.from.displayName}>
      {got.guessId === got.from.id ? "Чиний нууц найз. Чи зөв таасан байна!" : guess ? `Чиний нууц найз энэ байжээ. Чиний таамаг: ${guess.displayName}.` : "Энэ хугацаанд чиний нууц найз байсан."}
    </Scene>
  );
}

/** People come in until the draw. */
function Joining({ game, act, busy, mayPlay }: Part & Pick<SecretView, "mayPlay">) {
  const missing = MIN_PLAYERS - game.players.length;
  const draw = game.drawsOn && `${game.drawsOn === mongoliaDateKey() ? "өнөөдөр" : "маргааш"} ${OUT_HOUR}:00 цагт`;
  return (
    <section>
      {mayPlay && !game.playing && <button disabled={busy} onClick={async () => (await act({ action: "join" })) && buzz([14, 30, 14])} className="btn-game mb-6 w-full !py-4 text-base">Нэгдэх</button>}
      <h2 className="font-display text-xl font-bold">{game.players.length === 0 ? "Хараахан хэн ч нэгдээгүй" : game.playing ? "Чи нэгдсэн" : "Нэгдсэн хүмүүс"}</h2>
      {game.players.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-4">
          {game.players.map((p) => (
            <motion.li key={p.id} layout initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 20 }} className="flex w-16 flex-col items-center gap-1.5">
              <UserAvatar user={p} size={52} />
              <span className="line-clamp-2 text-center text-xs font-semibold leading-tight [overflow-wrap:anywhere]">{p.displayName}</span>
            </motion.li>
          ))}
        </ul>
      )}
      {game.manages && missing <= 0 && <button disabled={busy} onClick={async () => (await act({ action: "draw" })) && buzz([20, 40, 20, 40, 60])} className={`${mayPlay && !game.playing ? "btn-game-outline" : "btn-game"} mt-6 w-full !py-4 text-base`}>Сугалах</button>}
      <p className="mt-4 text-sm leading-snug text-muted-foreground">
        {missing > 0 ? `Дахиад ${missing} хүн нэгдвэл сугалж болно.` : draw && (game.manages ? `Чи дарахгүй бол ${draw} өөрөө сугална.` : `Сугалаа ${draw}, эсвэл түүнээс өмнө болно.`)}
      </p>
    </section>
  );
}

/** Nothing runs yet: start it, or hear what is missing. */
function NotYet({ secret, team, act, busy }: { secret: SecretView; team: Team; act: Act; busy: boolean }) {
  const { user } = useUser();
  const missing = MIN_PLAYERS - secret.team.members + (secret.mayPlay ? 0 : 1);
  if (!secret.mayStart) {
    return (
      <section>
        <h2 className="font-display text-xl font-bold">Багшдаа санал болгоорой</h2>
        <p className="mt-1 leading-snug text-muted-foreground">Ангийн нууц найзыг багш эхлүүлнэ. Дараа нь чамд мэдэгдэл ирнэ.</p>
      </section>
    );
  }
  if (missing > 0) {
    return (
      <section>
        <h2 className="font-display text-xl font-bold">Дахиад {missing} хүн хэрэгтэй</h2>
        <p className="mt-1 leading-snug text-muted-foreground">Хоёулаа байвал нууц биш болчихно. {MIN_PLAYERS} ба түүнээс олуулаа тоглоорой.</p>
        {team.code && <button onClick={() => shareTeam({ ...team, code: team.code! }, user?.id)} className="btn-game mt-4 w-full !py-4 text-base">Багтаа урих</button>}
      </section>
    );
  }
  return (
    <section>
      <h2 className="mb-3 font-display text-xl font-bold">Нууц хэзээ задрах вэ?</h2>
      <DayPick act={act} busy={busy} />
    </section>
  );
}

function Game({ team, chips }: { team: Team; chips: React.ReactNode }) {
  const { user } = useUser();
  const { secret, isError, mutate } = useSecret(team.id);
  const { mutate: refreshTeams } = useLobbies();
  const [busy, setBusy] = useState(false);
  const game = secret?.game;
  const opened = useSeen(game?.id, user?.id).out;

  // Whoever has the page open at eight sees it come out
  const waits = game && game.stage !== "out" ? game.day : null;
  useEffect(() => {
    if (!waits) return;
    const left = outAt(waits).getTime() - Date.now();
    if (left > 86_400_000) return;
    const t = setTimeout(() => mutate(), Math.max(0, left) + 1500);
    return () => clearTimeout(t);
  }, [waits, mutate]);

  const act: Act = async (step) => {
    setBusy(true);
    try {
      await mutate(fetchJson(`/api/secret?team=${team.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(step) }), { revalidate: false });
      refreshTeams();
      // What happens now, happens in the box
      if (["start", "draw", "show"].includes(step.action)) window.scrollTo({ top: 0 });
      return true;
    } catch (e) {
      toast.error(why(e));
      // Somebody else may have been faster
      mutate();
      return false;
    } finally {
      setBusy(false);
    }
  };
  const ask = async (action: "leave" | "cancel" | "show", title: string, text: string, yes: string, danger = true) =>
    (await askConfirm({ title, text, yes, danger })) && act({ action });

  if (!secret && isError) return <Failed error={isError} retry={() => mutate()}>{chips}</Failed>;
  if (!secret || !user) return <><Scene box="shut" /><div className={BODY}>{chips}</div></>;

  const { mayPlay, mayStart } = secret;
  // Nothing on the page tells who it was before they open the box
  const boxWaits = !opened && !!game?.got?.from;
  const openBox = () => {
    buzz([20, 60, 20, 60, 50]);
    markSeen(game!.id, user.id, { out: true });
    setTimeout(celebrate, 250);
  };
  const part = { act, busy, myId: user.id };
  const quiet = "press min-h-11 px-3 text-sm font-semibold text-muted-foreground underline underline-offset-4";
  return (
    <>
      {!game ? (
        <Invitation />
      ) : game.stage === "joining" ? (
        <JoiningScene game={game} mayPlay={mayPlay} />
      ) : game.stage === "running" ? (
        <RunningScene key={game.id} game={game} />
      ) : (
        <OutScene key={game.id} game={game} waits={boxWaits} onOpen={openBox} />
      )}

      <div className={BODY}>
        {chips}
        {boxWaits ? (
          <button onClick={openBox} className="btn-game w-full !py-4 text-base lg:w-auto lg:!px-10">Хайрцгаа нээх</button>
        ) : game?.stage === "out" ? (
          <SecretOut {...part} game={game} mayStart={mayStart} />
        ) : (
          <div className={TWO}>
            {game?.stage === "running" && game.playing ? (
              <>
                <div className={COLUMN}>{game.give ? <SecretGive {...part} game={game} /> : <HowItWorks />}</div>
                <div className={COLUMN}><SecretGot {...part} game={game} /></div>
              </>
            ) : (
              <>
                {!game ? <NotYet secret={secret} team={team} act={act} busy={busy} /> : game.stage === "joining" ? <Joining {...part} game={game} mayPlay={mayPlay} /> : (
                  <section>
                    <h2 className="font-display text-xl font-bold">{mayPlay ? "Дараагийн удаа амжаарай" : "Одоо сурагчдын ээлж"}</h2>
                    <p className="mt-1 leading-snug text-muted-foreground">{mayPlay ? "Сугалаа болчихсон. Гэхдээ сайн зүйл хийхэд сугалаа хэрэггүй." : "Хэн хэнийх болохыг чи ч бас сүүлд нь мэднэ. Хэрэгтэй бол тоглоомыг зогсоож болно."}</p>
                  </section>
                )}
                <HowItWorks />
              </>
            )}
          </div>
        )}

        {game && game.stage !== "out" && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 lg:-mx-3 lg:justify-start">
            {game.manages && game.stage === "running" && game.left === 0 && (
              <button disabled={busy} onClick={() => ask("show", "Одоо задлах уу?", "Бүгд хэн хэнийх байсныг шууд харна. Хамт цугласан үедээ дарвал хамгийн гоё.", "Задлах", false)} className="btn-game-outline my-2 w-full lg:mx-3 lg:w-auto">Одоо задлах</button>
            )}
            {game.playing && <button disabled={busy} onClick={() => ask("leave", "Тоглоомоос гарах уу?", game.stage === "running" ? "Чиний найзыг өөр хүн үргэлжлүүлж хариуцна. Буцаж орох боломжгүй." : "Сугалаа болох хүртэл дахин нэгдэж болно.", "Гарах")} className={quiet}>Тоглоомоос гарах</button>}
            {game.stops && <button disabled={busy} onClick={() => ask("cancel", "Тоглоомыг цуцлах уу?", game.stage === "running" ? "Бүх хүнд зогсоно. Хийсэн зүйл, илгээмжүүд бүгд устана." : "Бүх хүнд зогсоно. Дараа дахин эхлүүлж болно.", "Цуцлах")} className={quiet}>Тоглоомыг цуцлах</button>}
          </div>
        )}
      </div>
    </>
  );
}

/** Which team is worth looking at first */
const ORDER = { out: 1, running: 0, joining: 2 };
const first = (teams: Team[]) => [...teams].sort((a, b) => (a.secret ? ORDER[a.secret.stage] : 3) - (b.secret ? ORDER[b.secret.stage] : 3))[0];

function Secret() {
  const params = useSearchParams();
  const { lobbies, isLoading, isError, mutate } = useLobbies();
  const teams = lobbies as Team[];
  // The address says which team it is, so that a message about another team shows that one while the page is open
  const picked = params.get("team");
  // It must not jump to another team while somebody plays, so the first choice stays
  const [start, setStart] = useState<string | null>(null);
  if (!start && teams.length > 0) setStart(first(teams).id);
  const team = teams.find((t) => t.id === picked) ?? teams.find((t) => t.id === start);

  if (isLoading) return <Scene box="shut" />;
  if (isError && !team) return <Failed error={isError} retry={() => mutate()} />;
  if (!team) {
    return (
      <>
        <Invitation />
        <div className={BODY}>
          <div className={TWO}>
            <section>
              <h2 className="font-display text-xl font-bold">Эхлээд багтай бол</h2>
              <p className="mt-1 leading-snug text-muted-foreground">Нууц найзыг багаараа тоглодог. {MIN_PLAYERS} хүн байхад л хангалттай.</p>
              <Link href="/lobbies" className="btn-game mt-4 w-full text-center !py-4 text-base">Багтай болох</Link>
            </section>
            <HowItWorks />
          </div>
        </div>
      </>
    );
  }
  const chips = teams.length > 1 && (
    <div role="radiogroup" aria-label="Аль баг" className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
      {teams.map((t) => (
        <button key={t.id} role="radio" aria-checked={t.id === team.id} onClick={() => window.history.replaceState(null, "", `/secret?team=${t.id}`)} className={`press min-h-11 max-w-[14rem] flex-shrink-0 truncate rounded-full px-4 text-sm font-semibold ${t.id === team.id ? "bg-foreground text-background" : "bg-secondary"}`}>{t.name}</button>
      ))}
    </div>
  );
  return <Game key={team.id} team={team} chips={chips} />;
}

/** «Нууц найз»: everybody in a team secretly cares for one other person, until the evening on which it all comes out. */
export default function SecretPage() {
  return (
    <div className="relative">
      <TopBar title="Нууц найз" overlay showBack />
      <Suspense fallback={<Scene box="shut" />}>
        <Secret />
      </Suspense>
    </div>
  );
}
