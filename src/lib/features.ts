export type FeatureState = "open" | "beta" | "soon";
export type Feature = "classes" | "map" | "pushups";

/**
 * What is not finished yet. "soon" is closed: its page shows a lock and the server refuses. "beta" is open with a label,
 * because it still has to prove itself on real phones. To open a feature for everybody write "open": the words of the help
 * page follow by themselves. Safe for client and server.
 */
export const FEATURES: Record<Feature, FeatureState> = {
  // School classes, their ranking and their contest: nobody has tried them with a real class yet
  classes: "soon",
  map: "beta",
  pushups: "beta",
};

/** Admins go through a closed door, to try what is behind it. */
export const isClosed = (feature: Feature, user?: { isAdmin?: boolean } | null) => FEATURES[feature] === "soon" && !user?.isAdmin;

export const SOON = "Тун удахгүй";
export const BETA = "Туршилт";
/** The answer of the server to somebody who finds a closed door */
export const SOON_ANSWER = "Энэ хэсгийг хөгжүүлж байна. Тун удахгүй нээнэ";
