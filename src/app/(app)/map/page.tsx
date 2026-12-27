"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronDown, CloudFog, LocateFixed, Plus, PowerOff, Radio, UsersRound, Zap } from "lucide-react";
import { StateTag } from "@/components/Soon";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import { FadeIn } from "@/components/AnimatedList";
import { REPEAT_MS } from "@/lib/map-rules";
import { useLobbies, useLocations, useUser } from "@/lib/swr";
import { townOf } from "@/lib/towns";
import { getPusherClient, lobbyChannelName, userChannelName } from "@/lib/pusher-client";
import type { FriendLocation } from "@/components/MapView";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

const SHARE_THROTTLE_MS = 8_000; // don't POST more often than this
const LIVE_ONLY_MS = 120_000; // how long a live marker survives without being in the snapshot

type IncomingLocation = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  equippedFrameValue?: string | null;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  updatedAt: string;
};

type Member = { id: string; username: string; displayName: string; avatarUrl: string | null; equippedFrameValue?: string | null };

const FACTS = [
  { icon: UsersRound, text: "Байршлыг чинь зөвхөн багийнхан чинь харна." },
  { icon: Zap, text: "Quest батлагдсаны дараа 1 цаг бие биенээ газрын зураг дээр харна." },
  { icon: PowerOff, text: "Хуудаснаас гармагц чиний байршил өөрөө унтарна. Утас чинь унтарвал 10 минутын дараа арилна." },
];

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const s = Math.floor(diff / 1000);
  if (s < 90) return "одоо";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}м`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}ц`;
  return `${Math.floor(h / 24)}ө`;
}

export default function MapPage() {
  const { user } = useUser();
  const { lobbies: all, isLoading: teamsLoading } = useLobbies();
  // A school class has no map
  const lobbies = useMemo(() => (all as { id: string; name: string; kind: string; members: { userId: string; user: Member }[] }[]).filter((l) => l.kind === "TEAM"), [all]);
  const [selectedLobby, setSelectedLobby] = useState<string>("");
  const [sharing, setSharing] = useState(false);
  const [myPos, setMyPos] = useState<{ lat: number; lng: number; accuracy?: number | null } | null>(null);
  const [focusUserId, setFocusUserId] = useState<string | null>(null);

  const lobbyId = selectedLobby || lobbies?.[0]?.id || "";
  const { locations, fogOfWar, isLoading, mutate } = useLocations(lobbyId);

  // ── Live overlay: incoming updates from Pusher get merged on top of the SWR cache ──
  const [liveMap, setLiveMap] = useState<Record<string, IncomingLocation>>({});

  useEffect(() => {
    // Reset live cache whenever lobby changes
    setLiveMap({});
  }, [lobbyId]);

  // Default to first lobby
  useEffect(() => {
    if (!selectedLobby && lobbies?.length > 0) setSelectedLobby(lobbies[0].id);
  }, [lobbies, selectedLobby]);

  // ─────────────────────────────────────────────
  // PUSHER SUBSCRIPTION
  // ─────────────────────────────────────────────
  const lobbyMembers = lobbies?.find((l: { id: string }) => l.id === lobbyId)?.members;
  const memberIds = useMemo(
    () => new Set<string>((lobbyMembers ?? []).map((m: { userId: string }) => m.userId)),
    [lobbyMembers],
  );
  const myId = user?.id;

  useEffect(() => {
    if (!lobbyId || !myId || fogOfWar) return;
    const client = getPusherClient();
    if (!client) return;

    // Positions arrive on my own channel: the server sends them only to players who cleared
    // the fog. RealtimeProvider owns that subscription, so it is never unsubscribed here.
    const mine = client.subscribe(userChannelName(myId));
    const lobbyChannel = lobbyChannelName(lobbyId);
    const lobby = client.subscribe(lobbyChannel);

    const onUpdate = (p: IncomingLocation) => {
      // One event covers every lobby we share, so skip people outside the selected one
      if (!p?.userId || !memberIds.has(p.userId)) return;
      setLiveMap((prev) => ({ ...prev, [p.userId]: p }));
    };
    const onOffline = (p: { userId: string }) => {
      if (!p?.userId) return;
      setLiveMap((prev) => {
        const next = { ...prev };
        delete next[p.userId];
        return next;
      });
      // The snapshot may still hold this marker
      mutate();
    };

    mine.bind("location:update", onUpdate);
    lobby.bind("location:offline", onOffline);

    return () => {
      mine.unbind("location:update", onUpdate);
      lobby.unbind("location:offline", onOffline);
      client.unsubscribe(lobbyChannel);
    };
  }, [lobbyId, myId, memberIds, fogOfWar, mutate]);

  // ─────────────────────────────────────────────
  // LOCATION SHARING — geolocation watcher
  // ─────────────────────────────────────────────
  const watchIdRef = useRef<number | null>(null);
  const lastPostRef = useRef<number>(0);
  const unmountedRef = useRef(false);
  const foggyRef = useRef(false);
  useEffect(() => void (foggyRef.current = fogOfWar), [fogOfWar]);
  // A late POST would turn sharing back on after the DELETE, so stopping aborts it
  const postRef = useRef<AbortController | null>(null);
  const fixRef = useRef<[number, number, number | null, number | null, number | null] | null>(null);

  /** True when the server has the place */
  const postLocation = useCallback(
    async (lat: number, lng: number, acc: number | null, heading: number | null, speed: number | null): Promise<boolean> => {
      fixRef.current = [lat, lng, acc, heading, speed];
      const now = Date.now();
      if (now - lastPostRef.current < SHARE_THROTTLE_MS) return true;
      lastPostRef.current = now;
      const post = new AbortController();
      postRef.current = post;
      return fetch("/api/location", {
        method: "POST",
        signal: post.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          accuracy: acc ?? undefined,
          heading: heading ?? undefined,
          speed: speed ?? undefined,
        }),
      }).then((r) => r.ok, () => false);
    },
    [],
  );

  const stopSharing = useCallback(async () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    postRef.current?.abort();
    lastPostRef.current = 0;
    fixRef.current = null;
    setSharing(false);
    // A marker that says "now" would look as if the others still saw it
    setMyPos(null);
    const gone = await fetch("/api/location", { method: "DELETE" }).then((r) => r.ok, () => false);
    // Nobody may believe that the place is gone while the server still has it
    if (!gone) toast.error("Интернэт алга. Сүүлийн байршил чинь 10 минутын дотор өөрөө арилна");
  }, []);

  const startSharing = useCallback(() => {
    if (!("geolocation" in navigator)) {
      toast.error("Энэ төхөөрөмж байршил тогтоож чадахгүй байна");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // The first fix can take seconds. Do not start if the user left meanwhile.
        if (unmountedRef.current || watchIdRef.current !== null) return;
        const { latitude, longitude, accuracy, heading, speed } = pos.coords;
        setMyPos({ lat: latitude, lng: longitude, accuracy });
        setSharing(true);
        postLocation(latitude, longitude, accuracy ?? null, heading ?? null, speed ?? null).then((there) => {
          // Stopped, or left the page, before the answer came
          if (watchIdRef.current === null) return;
          if (there) toast.success(foggyRef.current ? "Асаалттай. Quest чинь батлагдмагц багийнхан чинь харна" : "Багийнхан чинь чамайг харж байна");
          else {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
            lastPostRef.current = 0;
            fixRef.current = null;
            setSharing(false);
            setMyPos(null);
            toast.error("Байршлыг чинь илгээж чадсангүй. Дахин оролдоорой");
          }
        });

        const id = navigator.geolocation.watchPosition(
          (p) => {
            const { latitude: lat, longitude: lng, accuracy: acc, heading: hd, speed: sp } = p.coords;
            setMyPos({ lat, lng, accuracy: acc });
            postLocation(lat, lng, acc ?? null, hd ?? null, sp ?? null);
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
        );
        watchIdRef.current = id;
      },
      (err) => {
        toast.error(err.code === 1 ? "Байршил зөвшөөрөл өгөгдсөнгүй" : "Байршил авч чадсангүй");
      },
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  }, [postLocation]);

  // Somebody who stands still sends nothing new, and would leave the map of the others after a while
  useEffect(() => {
    if (!sharing) return;
    const id = setInterval(() => {
      if (fixRef.current && document.visibilityState === "visible") postLocation(...fixRef.current);
    }, REPEAT_MS);
    return () => clearInterval(id);
  }, [sharing, postLocation]);

  const toggleSharing = useCallback(() => {
    if (sharing) {
      stopSharing();
    } else {
      startSharing();
    }
  }, [sharing, startSharing, stopSharing]);

  // Leaving the map, or closing the tab, stops sharing on the server as well.
  // `keepalive` lets the request finish after the page is gone.
  useEffect(() => {
    const stopNow = () => {
      if (watchIdRef.current === null) return;
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      postRef.current?.abort();
      fixRef.current = null;
      setSharing(false);
      setMyPos(null);
      fetch("/api/location", { method: "DELETE", keepalive: true }).catch(() => {});
    };
    window.addEventListener("pagehide", stopNow);
    unmountedRef.current = false;
    return () => {
      window.removeEventListener("pagehide", stopNow);
      unmountedRef.current = true;
      stopNow();
    };
  }, []);

  // Re-tick every 20s so the "online" tally stays fresh even with no incoming events.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, []);

  // ─────────────────────────────────────────────
  // MERGE: SWR snapshot + Pusher live overlay
  // ─────────────────────────────────────────────
  const mergedLocations: FriendLocation[] = useMemo(() => {
    const byId = new Map<string, FriendLocation>();
    for (const l of locations ?? []) {
      // The server lists me too, but `myPos` carries my own marker
      if (user && l.userId === user.id) continue;
      byId.set(l.userId, l as FriendLocation);
    }
    for (const [uid, p] of Object.entries(liveMap)) {
      // never display yourself in friends list — `myPos` carries that
      if (user && uid === user.id) continue;
      // Gone from the snapshot and silent: they stopped sharing or their fog came back
      if (!byId.has(uid) && now - new Date(p.updatedAt).getTime() > LIVE_ONLY_MS) continue;
      byId.set(uid, {
        userId: p.userId,
        username: p.username,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
        equippedFrameValue: p.equippedFrameValue,
        latitude: p.latitude,
        longitude: p.longitude,
        accuracy: p.accuracy ?? null,
        updatedAt: p.updatedAt,
      });
    }
    return Array.from(byId.values()).sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  }, [locations, liveMap, user, now]);

  const onlineCount = mergedLocations.filter(
    (l) => now - new Date(l.updatedAt).getTime() < 90_000,
  ).length + (sharing ? 1 : 0);

  const team = lobbies.find((l) => l.id === lobbyId);
  const at = new Map(mergedLocations.map((l) => [l.userId, timeAgo(l.updatedAt)]));
  /** I stand first in the list, then everybody who is on the map */
  const seen = (m: { userId: string }) => (m.userId === myId ? 2 : at.has(m.userId) ? 1 : 0);

  // ─────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────
  return (
    // From the clock of the phone down to the menu, so the page itself never scrolls
    <div className="flex h-[calc(100dvh-3.55rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col overflow-clip lg:h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:pb-8">
      <TopBar
        showBack
        title="Хаана"
        feature="map"
        rightAction={
          // Without a team nobody could see me anyway
          team && <button
            onClick={toggleSharing}
            aria-pressed={sharing}
            className={`press inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-bold ${sharing ? "bg-volt text-ink" : "bg-secondary"}`}
          >
            <Radio size={17} aria-hidden="true" className={`max-[359px]:hidden ${sharing ? "animate-pulse" : ""}`} />
            {sharing ? "Зогсоох" : "Харуулах"}
          </button>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-6 lg:px-8 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-8">
        <div className={`flex-shrink-0 px-4 pt-3 pb-2 lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:p-0 ${team ? "" : "max-lg:hidden"}`}>
          {team && (
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <select
                  value={selectedLobby}
                  onChange={(e) => setSelectedLobby(e.target.value)}
                  aria-label="Баг"
                  className="h-11 w-full bg-secondary border border-border rounded-xl px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-volt/40 appearance-none pr-9"
                >
                  {(lobbies ?? []).map((l: any) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
                <ChevronDown size={19} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              </div>
              <div className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-secondary px-3.5 text-sm font-semibold">
                <span className={`h-2.5 w-2.5 rounded-full ${onlineCount ? "bg-neon-green" : "bg-muted-foreground"}`} /> {onlineCount} гадаа
              </div>
              <StateTag feature="map" className="h-11 rounded-xl px-3 lg:hidden" />
            </div>
          )}

          {/* A wide screen has room for the whole team beside the map */}
          <div className="hidden lg:block">
            {team && user && (
              <ul className="mt-4">
                {[...team.members].sort((a, b) => seen(b) - seen(a)).map(({ user: p }) => {
                  const me = p.id === user.id;
                  const status = me ? (sharing ? "одоо" : "унтраалттай") : (at.get(p.id) ?? "харагдахгүй");
                  return (
                    <li key={p.id} className="border-b border-border last:border-0">
                      <button
                        onClick={() => setFocusUserId(me ? "__me__" : p.id)}
                        disabled={me ? !myPos : !at.has(p.id)}
                        className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition-colors enabled:hover:bg-secondary"
                      >
                        <UserAvatar user={p} size={42} linkToProfile={false} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{me ? "Чи" : p.displayName}</span>
                        <span className={`text-[13px] font-semibold ${status === "одоо" ? "text-neon-green" : "text-muted-foreground"}`}>{status}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <ul className={`space-y-4 rounded-3xl bg-secondary p-5 ${team ? "mt-6" : ""}`}>
              {FACTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-[15px] leading-snug">
                  <Icon size={20} className="mt-px flex-shrink-0 text-volt" aria-hidden="true" /> {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* MAP */}
        <div className="relative isolate flex-1 min-h-0 lg:overflow-hidden lg:rounded-[2rem]">
          {teamsLoading ? (
            <div className="skeleton-shimmer h-full w-full" />
          ) : (lobbies?.length ?? 0) === 0 ? (
            <>
              <MapView covered locations={[]} myPosition={null} home={townOf(user?.town).at} />
              <NoTeam me={user} />
            </>
          ) : fogOfWar && !isLoading ? (
            <>
              <MapView covered locations={[]} myPosition={myPos} home={townOf(user?.town).at} me={user ? {
                displayName: user.displayName,
                avatarUrl: user.avatarUrl ?? null,
                equippedFrameValue: user.equippedFrameValue ?? null,
              } : null} />
              <FogOverlay />
            </>
          ) : isLoading || !user ? (
            <div className="h-full">
              <div className="skeleton-shimmer h-full w-full" />
            </div>
          ) : (
            <MapView
              locations={mergedLocations}
              myPosition={myPos}
              home={townOf(user?.town).at}
              me={user ? {
                displayName: user.displayName,
                avatarUrl: user.avatarUrl ?? null,
                equippedFrameValue: user.equippedFrameValue ?? null,
              } : null}
              focusUserId={focusUserId}
              onFocused={() => setFocusUserId(null)}
            />
          )}

          {/* Bottom carousel of friends */}
          {!fogOfWar && (mergedLocations.length > 0 || myPos) && (
            <FriendCarousel
              me={user ? {
                id: user.id,
                displayName: user.displayName,
                avatarUrl: user.avatarUrl ?? null,
                equippedFrameValue: user.equippedFrameValue ?? null,
                live: sharing,
              } : null}
              friends={mergedLocations}
              onFocusMe={() => myPos && setFocusUserId("__me__")}
              onFocusFriend={(id) => setFocusUserId(id)}
            />
          )}

          {/* Recenter FAB */}
          {!fogOfWar && myPos && (
            <button
              onClick={() => setFocusUserId("__me__")}
              className="absolute top-3 right-3 z-[400] w-11 h-11 rounded-full bg-background border border-border flex items-center justify-center text-foreground shadow-lg hover:text-volt transition-colors lg:right-4 lg:top-[7.75rem] lg:rounded-2xl"
              aria-label="Намайг харах"
            >
              <LocateFixed size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────── */
/* Sub-components                             */
/* ────────────────────────────────────────── */

function FogOverlay() {
  return (
    <div className="absolute inset-0 z-[500] flex items-center justify-center bg-background/70 p-6">
      <FadeIn className="max-w-xs text-center">
        <CloudFog size={52} strokeWidth={1.5} className="mx-auto text-neon-blue" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-extrabold">Манан дундуур юу ч харагдахгүй</h2>
        <p className="mt-2 leading-relaxed">Нэг quest батлуул. Багийнхан чинь газрын зураг дээр 1 цаг харагдана, чи ч бас тэдэнд харагдана.</p>
        <Link href="/quests" className="btn-game mt-5">Манан арилгах</Link>
      </FadeIn>
    </div>
  );
}

/** A friend is still missing here */
const Place = () => (
  <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground bg-background/60 text-muted-foreground"><Plus size={24} /></span>
);

function NoTeam({ me }: { me?: { displayName: string; avatarUrl: string | null; equippedFrameValue?: string | null } | null }) {
  return (
    <div className="absolute inset-0 z-[500] flex items-center justify-center bg-background/70 p-6">
      <FadeIn className="max-w-xs text-center">
        <span className="mb-4 flex justify-center gap-2" aria-hidden="true">
          <Place />
          {me && <UserAvatar user={me} size={64} linkToProfile={false} ring />}
          <Place />
        </span>
        <h2 className="font-display text-2xl font-extrabold">Эхлээд багтай бол</h2>
        <p className="mt-2 leading-relaxed">Багийнхан чинь хаана яваа нь энд харагдана. Өөр хэн ч харахгүй.</p>
        <Link href="/lobbies" className="btn-game mt-5">Багтай болох</Link>
      </FadeIn>
    </div>
  );
}

function FriendCarousel({
  me,
  friends,
  onFocusMe,
  onFocusFriend,
}: {
  me: { id: string; displayName: string; avatarUrl: string | null; equippedFrameValue: string | null; live: boolean } | null;
  friends: FriendLocation[];
  onFocusMe: () => void;
  onFocusFriend: (userId: string) => void;
}) {
  return (
    <div className="absolute bottom-8 left-0 right-0 z-[400] px-3 pointer-events-none lg:hidden">
      <div className="pointer-events-auto bg-background border border-border rounded-2xl p-2 shadow-2xl">
        <div className="flex gap-2 overflow-x-auto hide-scrollbar snap-x">
          {me && (
            <CarouselCard
              onClick={onFocusMe}
              displayName="Чи"
              avatarUrl={me.avatarUrl}
              frame={me.equippedFrameValue}
              status={me.live ? "одоо" : "унтраалттай"}
            />
          )}
          {friends.length === 0 && !me && (
            <div className="px-4 py-2 text-xs text-muted-foreground">
              Одоо хэн ч харагдахгүй байна
            </div>
          )}
          {friends.map((f) => (
            <CarouselCard
              key={f.userId}
              displayName={f.displayName}
              avatarUrl={f.avatarUrl}
              frame={f.equippedFrameValue}
              status={timeAgo(f.updatedAt)}
              onClick={() => onFocusFriend(f.userId)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CarouselCard({
  displayName,
  avatarUrl,
  frame,
  status,
  onClick,
}: {
  displayName: string;
  avatarUrl: string | null;
  frame?: string | null;
  status: string;
  onClick: () => void;
}) {
  const live = status === "одоо";
  return (
    <button
      onClick={onClick}
      className="snap-start flex-shrink-0 flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl hover:bg-secondary/60 transition-all active:scale-95"
      style={{ minWidth: 76 }}
    >
      <div className="relative">
        <UserAvatar
          user={{ displayName, avatarUrl, equippedFrameValue: frame ?? null }}
          size={40}
          linkToProfile={false}
        />
        {live && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-neon-green border-2 border-background animate-pulse" />
        )}
      </div>
      <div className="text-[13px] font-semibold text-foreground max-w-[72px] truncate">
        {displayName}
      </div>
      <div
        className={`text-[12px] ${
          live ? "text-neon-green" : "text-muted-foreground"
        }`}
      >
        {status}
      </div>
    </button>
  );
}
