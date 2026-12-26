// How long a place on the map of a team is good for. Safe for client and server.

/** A phone that went silent leaves the map after this long: its battery died, or the app was closed without a word. */
export const PLACE_MS = 10 * 60_000;
/** Somebody who stands still sends nothing new, so an open page repeats its place this often. */
export const REPEAT_MS = 2 * 60_000;
/** From here on a place is a guess, for example on a computer without GPS. The map says how far off it can be. */
export const ROUGH_M = 500;

export const roughWords = (accuracy: number | null | undefined) => (accuracy && accuracy >= ROUGH_M ? `±${Math.max(1, Math.round(accuracy / 1000))} км` : null);
