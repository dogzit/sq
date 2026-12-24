export type GameTypeStr = "RPS" | "TTT" | "COIN_FLIP";

export const MIN_BET = 5;
/** Kept small, because most players are minors. Pure luck is played for nothing at all. */
export const MAX_BET: Record<GameTypeStr, number> = { RPS: 50, TTT: 50, COIN_FLIP: 0 };

export type RPSMove = "ROCK" | "PAPER" | "SCISSORS";
export type Side = "HEADS" | "TAILS";

export interface RPSState {
  type: "RPS";
  moves: Record<string, RPSMove | "HIDDEN">;
  done: boolean;
  winnerId: string | null;
  draw: boolean;
}

export interface TTTState {
  type: "TTT";
  board: (null | "X" | "O")[];
  turn: string;
  done: boolean;
  winnerId: string | null;
  draw: boolean;
}

export interface CoinFlipState {
  type: "COIN_FLIP";
  hostPick: Side | null;
  result: Side | null;
  done: boolean;
  winnerId: string | null;
  draw: boolean;
}

export type GameState = RPSState | TTTState | CoinFlipState;
