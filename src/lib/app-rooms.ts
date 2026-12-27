/**
 * The first part of every address that lies behind the sign-in. Whoever is signed out and opens one of these is sent to the sign-in.
 * Any other unknown address gets the page "Энд юу ч алга". A test compares the list with the folders, so a new page cannot be forgotten.
 */
export const APP_ROOMS: readonly string[] = [
  "achievements", "admin", "albums", "certificate", "city", "contest", "dashboard", "event", "feed", "games", "history", "holidays", "leaderboard", "lobbies", "map",
  "notifications", "pair", "plus", "profile", "pushups", "quests", "recap", "safe-mode", "secret", "shop", "team-tasks", "trivia", "users",
];

export const isAppRoom = (pathname: string) => APP_ROOMS.includes(pathname.split("/")[1]);
