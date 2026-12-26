import type { SecretGameView } from "@/lib/swr";

/** One step in the game. False when the server did not take it, and then the person has already read why. */
export type Act = (step: { action: "start" | "join" | "leave" | "cancel" | "draw" | "show" | "thanks" | "deed" | "parcel" | "guess"; id?: string; day?: string }) => Promise<boolean>;

export interface Part {
  game: SecretGameView;
  /** Who is looking */
  myId: string;
  act: Act;
  busy: boolean;
}
