import { CircleDollarSign, Grid3x3, Scissors } from "lucide-react";

export type GameType = "RPS" | "TTT" | "COIN_FLIP";

export const GAMES: Record<GameType, { mn: string; cls: string }> = {
  RPS: { mn: "Чулуу, даавуу, хайч", cls: "bg-neon-pink text-[#22000E]" },
  TTT: { mn: "X ба O", cls: "bg-neon-blue text-[#00202A]" },
  COIN_FLIP: { mn: "Зоос шидэх", cls: "bg-neon-gold text-[#241800]" },
};

export function GameIcon({ type, size = 20 }: { type: GameType; size?: number }) {
  const Icon = type === "RPS" ? Scissors : type === "TTT" ? Grid3x3 : CircleDollarSign;
  return <Icon size={size} aria-hidden="true" />;
}
