"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, KeyRound, Plus, Zap } from "lucide-react";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import UserAvatar from "@/components/UserAvatar";
import { fetchJson, useLobbies } from "@/lib/swr";
import { toast } from "sonner";

export default function LobbiesPage() {
  const router = useRouter();
  const { lobbies, isLoading, mutate } = useLobbies();
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [invites, setInvites] = useState<any[]>([]);

  useEffect(() => {
    fetchJson("/api/lobbies/invite")
      .then((d) => setInvites(d.invites || []))
      .catch(() => {});
  }, []);

  async function createLobby() {
    const res = await fetch("/api/lobbies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error); return; }
    toast.success("Баг үүслээ! Одоо найзуудаа урь");
    mutate();
    router.push(`/lobbies/${data.lobby.id}`);
  }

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

  const field =
    "w-full rounded-xl border border-border bg-secondary px-4 py-3.5 text-foreground focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt/40 placeholder:text-muted-foreground";

  return (
    <>
      <TopBar title="Баг" />

      <AnimatedList className="px-4 py-4 space-y-7 max-w-2xl mx-auto">
        {invites.length > 0 && (
          <AnimatedItem>
            <h2 className="mb-3 font-display text-lg font-bold">Урилга ирлээ</h2>
            <div className="space-y-2.5">
              {invites.map((inv: any) => (
                <div key={inv.id} className="game-card !border-neon-pink/60 p-4">
                  <h3 className="font-display text-base font-bold">{inv.lobby.name}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {inv.sender.displayName} урьсан, {inv.lobby._count.members} хүнтэй
                  </p>
                  <div className="mt-3 flex gap-3">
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
          <AnimatedItem>
            <h2 className="mb-3 font-display text-lg font-bold">Миний баг</h2>
            <div className="space-y-3">
              {lobbies.map((lobby: any) => (
                <Link key={lobby.id} href={`/lobbies/${lobby.id}`} className="game-card block p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="min-w-0 truncate font-display text-lg font-bold">{lobby.name}</h3>
                    <ChevronRight size={20} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex gap-2.5">
                      {lobby.members.slice(0, 6).map((m: any, i: number) => (
                        <span key={i} className="rounded-full ring-[3px] ring-card">
                          <UserAvatar user={m.user} size={36} linkToProfile={false} />
                        </span>
                      ))}
                      {lobby.members.length > 6 && (
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-xs font-bold ring-[3px] ring-card">
                          +{lobby.members.length - 6}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-volt tnum">
                      <Zap size={15} fill="currentColor" aria-hidden="true" /> {lobby._count.quests} quest
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </AnimatedItem>
        ) : (
          <AnimatedItem>
            <CityScene moon={false} className="flex h-60 items-end justify-center rounded-3xl pb-4">
              <Boss id="SCROLL" className="h-48 w-auto" />
            </CityScene>
            <h2 className="mt-5 font-display text-2xl font-extrabold leading-tight [text-wrap:balance]">Boss-ыг ганцаараа ялахгүй</h2>
            <p className="mt-2 text-[15px] leading-snug text-muted-foreground">
              3-10 найзаараа баг бол. Өдөр бүр шинэ quest ирнэ, хийсэн бүрээ бие биедээ баталж boss-ыг цохино.
            </p>
          </AnimatedItem>
        )}

        <AnimatedItem>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => { setShowCreate(true); setShowJoin(false); }}
              aria-expanded={showCreate}
              className="btn-game inline-flex items-center justify-center gap-2"
            >
              <Plus size={19} strokeWidth={3} aria-hidden="true" /> Баг үүсгэх
            </button>
            <button
              onClick={() => { setShowJoin(true); setShowCreate(false); }}
              aria-expanded={showJoin}
              className="btn-game-outline inline-flex items-center justify-center gap-2"
            >
              <KeyRound size={18} aria-hidden="true" /> Кодоор орох
            </button>
          </div>

          {showCreate && (
            <form onSubmit={(e) => { e.preventDefault(); createLobby(); }} className="mt-4 space-y-3">
              <label className="block text-sm font-semibold" htmlFor="lobby-name">Багийн нэр</label>
              <input id="lobby-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="10Б Шөнийн баг" className={field} />
              <button type="submit" disabled={!name.trim()} className="btn-game w-full">Үүсгэх</button>
            </form>
          )}

          {showJoin && (
            <form onSubmit={(e) => { e.preventDefault(); joinLobby(); }} className="mt-4 space-y-3">
              <label className="block text-sm font-semibold" htmlFor="lobby-code">Найзаасаа авсан 6 тэмдэгт</label>
              <input
                id="lobby-code"
                autoFocus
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
          )}
        </AnimatedItem>
      </AnimatedList>
    </>
  );
}
