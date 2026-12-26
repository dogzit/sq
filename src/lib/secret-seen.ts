import { useSyncExternalStore } from "react";

/** What somebody has already unwrapped in a game: how many parcels, and the box at the end. It stays on the device, apart for each player, because a family may share one phone. */
export interface Seen {
  parcels: number;
  out: boolean;
}

const KEY = "secret-seen";
/** Only the last games are kept */
const GAMES = 8;
const NOTHING: Seen = { parcels: 0, out: false };
let games: Record<string, Seen> | undefined;
const watchers = new Set<() => void>();

function read(): Record<string, Seen> {
  if (games) return games;
  games = {};
  try {
    games = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {};
  } catch {
    // Nothing is kept, so everything is still wrapped
  }
  return games!;
}

const keyOf = (game: string, player: string) => `${game} ${player}`;

export function markSeen(game: string, player: string, change: Partial<Seen>) {
  const key = keyOf(game, player);
  const { [key]: before = NOTHING, ...others } = read();
  games = { [key]: { ...before, ...change }, ...Object.fromEntries(Object.entries(others).slice(0, GAMES - 1)) };
  try {
    localStorage.setItem(KEY, JSON.stringify(games));
  } catch {
    // A private window may refuse. Then it lasts as long as the page.
  }
  watchers.forEach((changed) => changed());
}

const watch = (changed: () => void) => {
  watchers.add(changed);
  return () => void watchers.delete(changed);
};

export const useSeen = (game: string | undefined, player: string | undefined) =>
  useSyncExternalStore(watch, () => (game && player && read()[keyOf(game, player)]) || NOTHING, () => NOTHING);
