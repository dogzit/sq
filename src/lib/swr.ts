import { useSyncExternalStore } from "react";
import useSWR, { type SWRConfiguration } from "swr";
import type { BossState } from "@/lib/boss";
import type { CityView } from "@/lib/city";
import type { ClassRank } from "@/lib/classroom";
import { everyMinute } from "@/lib/clock";
import type { ContestView } from "@/lib/contest";
import { eventById, liveEvent, shownEvent } from "@/lib/events";
import type { PairState, SingleState } from "@/lib/pair";
import type { MonthPhotos, Recap } from "@/lib/recap";
import { isLive, onLiveChange } from "@/lib/pusher-client";
import type { SecretState } from "@/lib/secret";
import type { TeamList, TeamReport } from "@/lib/team-stats";
import { townOf } from "@/lib/towns";
import type { DayWeather } from "@/lib/weather";

/** BossState after JSON: dates are strings. */
export type BossBattle = Omit<BossState, "endsAt"> & { endsAt: string; unclaimed: { week: string; name: string; reward: { xp: number; coins: number } } | null };

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Fetch JSON, and throw on an error status so it never looks like an empty list. */
export async function fetchJson(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(data?.error || `Сервер хариулсангүй (${r.status}). Жаахан дараа дахин оролдоорой`, r.status);
  return data;
}

const fetcher = (url: string) => fetchJson(url);

/** Every question to the server wakes the database, so nothing is asked again while live news arrive. */
const useIsLive = () => useSyncExternalStore(onLiveChange, isLive, () => false);

const defaultConfig: SWRConfiguration = {
  revalidateOnFocus: false,     // don't refetch when tab gains focus
  revalidateIfStale: true,
  dedupingInterval: 5000,       // dedupe same requests within 5s
  errorRetryCount: 2,
  // Signed out, no access or not found will not fix itself
  shouldRetryOnError: (err) => !(err instanceof ApiError && err.status < 500),
};

export function useUser() {
  const { data, error, isLoading, mutate } = useSWR("/api/auth/me", fetcher, {
    ...defaultConfig,
    dedupingInterval: 30000,    // user data rarely changes — 30s cache
  });
  return {
    user: data?.user,
    isLoading,
    isError: error,
    mutate,
  };
}

export function useQuests(lobbyId?: string) {
  const url = lobbyId ? `/api/quests?lobbyId=${lobbyId}` : "/api/quests";
  const { data, error, isLoading, mutate } = useSWR(url, fetcher, defaultConfig);
  return {
    quests: data?.quests || [],
    isLoading,
    isError: error,
    mutate,
  };
}

/** What JSON makes of a type: dates become strings. */
type Json<T> = T extends Date ? string : T extends (infer U)[] ? Json<U>[] : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
export type PairView = Json<PairState>;
export type SingleView = Json<SingleState>;

/** The weeks of this person and of their teams, for the cards. Nobody needs them twice in one visit. */
export function useRecap(on = true) {
  const { data, error, isLoading, mutate } = useSWR<Recap>(on ? "/api/recap" : null, fetcher, { ...defaultConfig, dedupingInterval: 60_000 });
  return { recap: data, isLoading, isError: error, mutate };
}

export type MonthView = Json<MonthPhotos>;
/** The photos of one month, of a team or (without one) of this person */
export function useMonthPhotos(team: string | null, month: string) {
  const { data, error, isLoading, mutate } = useSWR<MonthView>(`/api/recap/photos?month=${month}${team ? `&team=${team}` : ""}`, fetcher, { ...defaultConfig, dedupingInterval: 60_000 });
  return { wall: data, isLoading, isError: error, mutate };
}

/** The pair of this user, or what they need to become one. */
export function usePair() {
  const { data, error, isLoading, mutate } = useSWR<{ pair: PairView | null; single: SingleView | null }>("/api/pair", fetcher, defaultConfig);
  return { pair: data?.pair ?? null, single: data?.single ?? null, isLoading, isError: error, mutate };
}

export type SecretView = Json<SecretState>;
export type SecretGameView = NonNullable<SecretView["game"]>;
/** The game of secret friends in a team. A phone may keep the page open over night, and then a new parcel can go: it asks again when somebody comes back. */
export function useSecret(team: string) {
  const { data, error, mutate } = useSWR<SecretView>(`/api/secret?team=${team}`, fetcher, { ...defaultConfig, revalidateOnFocus: true });
  return { secret: data, isError: error, mutate };
}

/** People this user has blocked. */
export function useBlocks() {
  const { data, mutate } = useSWR("/api/blocks", fetcher, defaultConfig);
  return { blocked: (data?.users ?? []) as { id: string; username: string; displayName: string }[], mutate };
}

export function useLobbies() {
  const { data, error, isLoading, mutate } = useSWR("/api/lobbies", fetcher, defaultConfig);
  return {
    lobbies: data?.lobbies || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useLobby(lobbyId: string) {
  const { data, error, isLoading, mutate } = useSWR(
    lobbyId ? `/api/lobbies/${lobbyId}` : null,
    fetcher,
    defaultConfig
  );
  return {
    lobby: data?.lobby,
    isLoading,
    isError: error,
    mutate,
  };
}

/** The ranking of the school classes this week */
export function useClasses() {
  const { data, error, isLoading } = useSWR<{ classes: ClassRank[] }>("/api/classes", fetcher, { ...defaultConfig, dedupingInterval: 60_000 });
  return { classes: data?.classes ?? [], isLoading, isError: error };
}

/** The contest that my class is in. Only people in a class ask for it. */
export function useContest() {
  const { lobbies, isLoading: waits } = useLobbies();
  const inClass = (lobbies as { kind: string }[]).some((l) => l.kind === "CLASSROOM");
  const { data, error, isLoading, mutate } = useSWR<{ contest: ContestView | null }>(inClass ? "/api/contest" : null, fetcher, defaultConfig);
  return { contest: data?.contest ?? null, isLoading: waits || isLoading, isError: error, mutate };
}

/** The common goal of everybody who plays */
export function useCity() {
  const { data, error, isLoading, mutate } = useSWR<CityView>("/api/city", fetcher, defaultConfig);
  return { city: data, isLoading, isError: error, mutate };
}

export function useSubmissions(questId?: string) {
  const url = questId ? `/api/submissions?questId=${questId}` : "/api/submissions";
  const { data, error, isLoading, mutate } = useSWR(url, fetcher, defaultConfig);
  return {
    submissions: data?.submissions || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useLeaderboard(lobbyId?: string) {
  const url = lobbyId ? `/api/leaderboard?lobbyId=${lobbyId}` : "/api/leaderboard";
  const { data, error, isLoading } = useSWR(url, fetcher, {
    ...defaultConfig,
    dedupingInterval: 15000,
  });
  return {
    leaderboard: data?.leaderboard || [],
    isLoading,
    isError: error,
  };
}

export function useShop() {
  const { data, error, isLoading, mutate } = useSWR("/api/shop", fetcher, defaultConfig);
  return {
    items: data?.items || [],
    purchased: data?.purchased || [],
    effects: data?.effects || [],
    userCoins: data?.userCoins || 0,
    isLoading,
    isError: error,
    mutate,
  };
}

export function useCheckIn() {
  const { data, error, isLoading, mutate } = useSWR("/api/checkin", fetcher, {
    ...defaultConfig,
    dedupingInterval: 30000,
  });
  return {
    checkedInToday: data?.checkedInToday || false,
    pendingReward: data?.pendingReward || 0,
    pendingXpReward: data?.pendingXpReward || 0,
    todayReward: data?.todayReward || 0,
    todayXpReward: data?.todayXpReward || 0,
    streak: data?.streak || 0,
    nextMilestone: data?.nextMilestone,
    isLoading,
    isError: error,
    mutate,
  };
}

export function useNotifications() {
  const live = useIsLive();
  const { data, error, isLoading, mutate } = useSWR("/api/notifications", fetcher, {
    ...defaultConfig,
    refreshInterval: live ? 0 : 30000,
    dedupingInterval: 10000,
  });
  return {
    notifications: data?.notifications || [],
    unreadCount: data?.unreadCount || 0,
    isLoading,
    isError: error,
    mutate,
  };
}

export function useAchievements() {
  const { data, error, isLoading, mutate } = useSWR("/api/achievements", fetcher, defaultConfig);
  return {
    achievements: data?.achievements || [],
    unlocked: data?.unlocked || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useFriendships(status?: "PENDING" | "ACCEPTED") {
  const url = status ? `/api/friendships?status=${status}` : "/api/friendships";
  const { data, error, isLoading, mutate } = useSWR(url, fetcher, defaultConfig);
  return {
    friendships: data?.friendships || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useSuggestedUsers() {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/users?suggest=true&limit=8",
    fetcher,
    defaultConfig
  );
  return {
    users: data?.users || [],
    isLoading,
    isError: error,
    mutate,
  };
}

export function useLocations(lobbyId: string) {
  const { data, error, isLoading, mutate } = useSWR(
    lobbyId ? `/api/location?lobbyId=${lobbyId}` : null,
    fetcher,
    {
      ...defaultConfig,
      // Pusher pushes live updates; SWR is just the warm-start snapshot + safety net.
      // Always every minute: a person who stopped sharing must disappear soon.
      refreshInterval: 60_000,
      dedupingInterval: 5000,
    }
  );
  return {
    locations: data?.locations || [],
    fogOfWar: data?.fogOfWar || false,
    visibleUntil: data?.visibleUntil,
    isLoading,
    isError: error,
    mutate,
  };
}

/** The weekly boss of a lobby. Without a lobbyId the server picks the user's most active lobby. */
export function useBoss(lobbyId?: string) {
  const url = lobbyId ? `/api/boss?lobbyId=${lobbyId}` : "/api/boss";
  const { data, error, isLoading, mutate } = useSWR(url, fetcher, defaultConfig);
  return {
    battle: (data?.battle ?? null) as BossBattle | null,
    isLoading,
    isError: error,
    mutate,
  };
}

/** Weather of the town that the player chose, for the scene. Rarely changes, so one request per visit. */
export function useWeather() {
  const { user } = useUser();
  const { data } = useSWR(user ? `/api/weather?town=${townOf(user.town).id}` : null, fetcher, { ...defaultConfig, dedupingInterval: 900_000, revalidateIfStale: false });
  return { weather: (data?.weather ?? null) as DayWeather | null, occasion: (data?.occasion ?? null) as string | null };
}

export interface EventProgress {
  event: string;
  quests: { key: string; questId: string | null; status: "PENDING" | "APPROVED" | "REJECTED" | null }[];
  done: number;
  /** Purchase id by value, for the rewards that are already theirs */
  owned: Record<string, string>;
  total: number;
}

/** The event of these days. Its words and pictures are in events.ts, so without an event nothing is asked. */
export function useEvent() {
  const id = useSyncExternalStore(everyMinute, () => shownEvent()?.id ?? null, () => null);
  const live = useSyncExternalStore(everyMinute, () => !!liveEvent(), () => false);
  const { data, mutate } = useSWR<EventProgress>(id ? "/api/event" : null, fetcher, defaultConfig);
  return { event: eventById(id), live, progress: data?.event === id ? data : undefined, mutate };
}

export interface PlusInfo {
  paymentsOn: boolean;
  canBuy: boolean;
  freeUntil: string | null;
  plus: { active: boolean; until: string | null };
  personal: { left: boolean; nextAt: string; quest: any | null };
  lobbies: { id: string; name: string; canManage: boolean; active: boolean; until: string | null; questTheme: string | null; bossLook: string | null }[];
}

/** Plus, the personal quest and the party choices. */
export function usePlus() {
  const { data, error, isLoading, mutate } = useSWR<PlusInfo>("/api/plus", fetcher, defaultConfig);
  return { info: data, isLoading, isError: error, mutate };
}

export const ADMIN_TEAMS = "/api/admin/lobbies";
/** Every team as an admin sees it, with how it is doing. */
export const useAdminTeams = () => useSWR<TeamList>(ADMIN_TEAMS, fetcher, defaultConfig);
/** One of them in full. */
export const useAdminTeam = (id: string) => useSWR<TeamReport>(`${ADMIN_TEAMS}/${id}`, fetcher, defaultConfig);
