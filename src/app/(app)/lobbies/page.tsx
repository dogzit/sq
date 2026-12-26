"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, House, KeyRound, Plus, School, Swords, Zap } from "lucide-react";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import HpBar from "@/components/boss/HpBar";
import { field } from "@/components/classroom/ClassFields";
import CreateGroup, { isKind } from "@/components/classroom/CreateGroup";
import PeopleToMeet from "@/components/People";
import QuestsNext from "@/components/QuestsNext";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import UserAvatar from "@/components/UserAvatar";
import { bossOfWeek } from "@/lib/bosses";
import { mongoliaWeekKey } from "@/lib/mongolia-time";
import { fetchJson, useBoss, useLobbies, type BossBattle } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";
import { toast } from "sonner";

const STEPS = [
  { title: "Багаа цуглуул", text: "Баг үүсгээд кодоо найзууддаа явуул." },
  { title: "Өдөр бүр шинэ quest", text: "Хийгээд нэг зураг илгээ. Багийнхан чинь баталж өгнө." },
  { title: "Боссыг цохи", text: "Батлагдсан quest бүр босст цохилт болно. Ялвал бүгд шагнал авна." },
];

const daysLeft = (endsAt: string) => Math.max(1, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86_400_000));

/** One team of mine: who is in it, what waits there today, and how its fight of the week goes. */
function TeamCard({ lobby, battle }: { lobby: any; battle: BossBattle | null }) {
  const party = battle?.party.slice(0, 6) ?? [];
  return (
    <Link href={`/lobbies/${lobby.id}`} className="game-card @container block h-full overflow-hidden">
      {battle && (
        <CityScene moon={false} tree={false} className="flex items-end gap-3 pl-3 pr-5 pt-4">
          <span className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-gradient-to-t from-[#0B0A16] via-[#0B0A16]/75 to-transparent" aria-hidden="true" />
          <Boss id={battle.boss.id} mood={battle.defeated ? "defeated" : "idle"} health={battle.hp / battle.maxHp} className="h-32 w-auto flex-shrink-0 @lg:h-44" />
          <span className="min-w-0 flex-1 pb-4 [text-shadow:0_2px_10px_rgba(0,0,0,.7)]">
            <span className="block truncate font-display text-xl font-black leading-tight @lg:text-3xl">{battle.boss.name}</span>
            <span className="mb-2 mt-0.5 block text-[13px] font-semibold tnum">{battle.defeated ? "Баг чинь ялсан" : `${daysLeft(battle.endsAt)} өдөр үлдсэн`}</span>
            <HpBar hp={battle.hp} max={battle.maxHp} className="block" />
          </span>
        </CityScene>
      )}
      <div className="p-4 @lg:px-5">
        <div className="flex items-center gap-3">
          <h3 className="min-w-0 flex-1 truncate font-display text-lg font-bold @lg:text-xl">{lobby.name}</h3>
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-volt tnum">
            <Zap size={15} fill="currentColor" aria-hidden="true" /> {lobby._count.quests} quest
          </span>
          <ChevronRight size={20} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
        </div>
        {lobby.kind === "CLASSROOM" && (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <School size={16} className="flex-shrink-0 text-neon-gold" aria-hidden="true" /> <span className="truncate">{lobby.school}</span>
          </p>
        )}
        {lobby.kind === "FAMILY" && (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <House size={16} className="flex-shrink-0 text-neon-gold" aria-hidden="true" /> Гэр бүл
          </p>
        )}
        {party.length > 0 ? (
          <>
            <ul className="mt-3 grid gap-x-8 gap-y-2.5 @md:grid-cols-2">
              {party.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <UserAvatar user={p} size={36} linkToProfile={false} />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{p.displayName}</span>
                  <span className={`inline-flex items-center gap-1 font-display text-sm font-bold tnum ${p.damage > 0 ? "" : "text-muted-foreground"}`}>
                    <Swords size={15} className={p.damage > 0 ? "text-neon-pink" : ""} aria-hidden="true" /> {p.damage}<span className="sr-only"> цохилт</span>
                  </span>
                </li>
              ))}
            </ul>
            {battle!.party.length > party.length && <p className="mt-2.5 text-sm text-muted-foreground tnum">Бас {battle!.party.length - party.length} хүн</p>}
          </>
        ) : (
          <div className="mt-3 flex gap-2.5">
            {lobby.members.slice(0, lobby.members.length > 5 ? 4 : 5).map((m: any, i: number) => (
              <span key={i} className="rounded-full ring-[3px] ring-card">
                <UserAvatar user={m.user} size={36} linkToProfile={false} />
              </span>
            ))}
            {lobby.members.length > 5 && (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-xs font-bold ring-[3px] ring-card">
                +{lobby.members.length - 4}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}

function Lobbies() {
  const router = useRouter();
  // The page for teachers leads here with ?new=class, the help with ?new=family
  const wanted = useSearchParams().get("new");
  const { lobbies, isLoading, mutate } = useLobbies();
  const { battle } = useBoss();
  const wide = useWide();
  const [form, setForm] = useState<"create" | "join" | null>(wanted ? "create" : null);
  const [code, setCode] = useState("");
  const [invites, setInvites] = useState<any[]>([]);

  useEffect(() => {
    fetchJson("/api/lobbies/invite")
      .then((d) => setInvites(d.invites || []))
      .catch(() => {});
  }, []);

  async function respondInvite(inviteId: string, action: "accept" | "decline") {
    const res = await fetch("/api/lobbies/invite", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteId, action }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error); return; }
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    if (action === "accept") {
      toast.success("Багтаа нэгдлээ!");
      mutate();
      router.push(`/lobbies/${data.lobbyId}`);
    } else {
      toast.info("Урилгаас татгалзлаа");
    }
  }

  async function joinLobby() {
    const res = await fetch("/api/lobbies/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error); return; }
    toast.success("Багтаа нэгдлээ!");
    mutate();
    router.push(`/lobbies/${data.lobby.id}`);
  }

  const alone = !isLoading && lobbies.length === 0;

  const joinForm = (
    <form onSubmit={(e) => { e.preventDefault(); joinLobby(); }} className="mt-4 space-y-3">
      <label className="block text-sm font-semibold" htmlFor="lobby-code">Багийнхнаасаа авсан 6 тэмдэгт</label>
      <input
        id="lobby-code"
        autoFocus={form === "join"}
        autoCapitalize="characters"
        autoComplete="off"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="ABC123"
        maxLength={6}
        className={`${field} text-center font-mono !text-2xl font-bold tracking-[0.3em]`}
      />
      <button type="submit" disabled={code.length !== 6} className="btn-game w-full">Нэгдэх</button>
    </form>
  );

  return (
    <AnimatedList className={`mx-auto max-w-2xl px-4 py-4 lg:max-w-none lg:px-8 ${alone ? "flex flex-col gap-7 lg:grid lg:grid-cols-2 lg:gap-x-8" : "space-y-7"}`}>
      {invites.length > 0 && (
        <AnimatedItem className="lg:col-span-2">
          <h2 className="mb-3 font-display text-lg font-bold">Урилга ирлээ</h2>
          <div className="space-y-2.5">
            {invites.map((inv: any) => (
              <div key={inv.id} className="game-card !border-neon-pink/60 p-4 lg:flex lg:items-center lg:gap-6">
                <div className="lg:flex-1">
                  <h3 className="font-display text-base font-bold">{inv.lobby.name}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {inv.sender.displayName} урьсан, {inv.lobby._count.members} хүнтэй
                  </p>
                </div>
                <div className="mt-3 flex gap-3 lg:mt-0">
                  <button onClick={() => respondInvite(inv.id, "decline")} className="btn-game-outline flex-1">Үгүй</button>
                  <button onClick={() => respondInvite(inv.id, "accept")} className="btn-game flex-[1.6]">Нэгдэх</button>
                </div>
              </div>
            ))}
          </div>
        </AnimatedItem>
      )}

      {isLoading ? (
        <SkeletonList count={2} />
      ) : lobbies.length > 0 ? (
        <AnimatedItem className="@container">
          <h2 className="mb-3 font-display text-lg font-bold">Миний баг</h2>
          <div className="grid gap-3 @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2">
            {lobbies.map((lobby: any) => (
              <TeamCard key={lobby.id} lobby={lobby} battle={battle?.lobby.id === lobby.id ? battle : null} />
            ))}
          </div>
        </AnimatedItem>
      ) : (
        <>
          <AnimatedItem className="lg:row-span-2">
            <CityScene moon={false} className="flex h-60 items-end justify-center rounded-3xl pb-4 lg:h-full lg:min-h-[22rem] lg:rounded-[2rem]">
              <Boss id={bossOfWeek(mongoliaWeekKey()).id} className="h-48 w-auto lg:h-72" />
            </CityScene>
          </AnimatedItem>
          <AnimatedItem className="-mt-2 lg:mt-0 lg:self-end">
            <h2 className="font-display text-2xl font-extrabold leading-tight [text-wrap:balance] lg:text-3xl">Боссыг ганцаараа ялахгүй</h2>
            <p className="mt-2 text-[15px] leading-snug text-muted-foreground">
              3-10 найзаараа баг бол. Өдөр бүр шинэ quest ирнэ, хийсэн бүрээ бие биедээ баталж боссыг цохино.
            </p>
          </AnimatedItem>
        </>
      )}

      {alone && wide ? (
        <AnimatedItem className="order-1 col-span-2 grid grid-cols-2 items-start gap-x-8">
          <section className="game-card p-5">
            <h2 className="font-display text-xl font-bold">Баг үүсгэх</h2>
            <CreateGroup first={isKind(wanted) ? wanted : "friends"} focus={!!wanted} />
          </section>
          <section className="game-card p-5">
            <h2 className="font-display text-xl font-bold">Кодоор орох</h2>
            {joinForm}
          </section>
        </AnimatedItem>
      ) : (
        <AnimatedItem>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setForm("create")}
              aria-expanded={form === "create"}
              className="btn-game inline-flex items-center justify-center gap-2"
            >
              <Plus size={19} strokeWidth={3} aria-hidden="true" /> Баг үүсгэх
            </button>
            <button
              onClick={() => setForm("join")}
              aria-expanded={form === "join"}
              className="btn-game-outline inline-flex items-center justify-center gap-2"
            >
              <KeyRound size={18} aria-hidden="true" /> Кодоор орох
            </button>
          </div>

          {form === "create" && <CreateGroup first={isKind(wanted) ? wanted : "friends"} />}
          {form === "join" && joinForm}
        </AnimatedItem>
      )}

      {alone && (
        <AnimatedItem>
          <ol className="space-y-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-3.5">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-volt font-display text-base font-extrabold text-ink">{i + 1}</span>
                <span>
                  <span className="block font-bold leading-snug">{step.title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </AnimatedItem>
      )}
      {alone && <AnimatedItem className="lg:order-2 lg:col-span-2"><QuestsNext title="Ганцаараа хийж болох quest" /></AnimatedItem>}
      {lobbies.length > 0 && (
        <>
          <AnimatedItem><QuestsNext /></AnimatedItem>
          <AnimatedItem><PeopleToMeet limit={4} /></AnimatedItem>
        </>
      )}
    </AnimatedList>
  );
}

export default function LobbiesPage() {
  return (
    <>
      <TopBar title="Баг" />
      <Suspense>
        <Lobbies />
      </Suspense>
    </>
  );
}
