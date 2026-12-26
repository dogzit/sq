import { CircleDollarSign, Grid3x3, Scissors } from "lucide-react";

export type GameType = "RPS" | "TTT" | "COIN_FLIP";

export const GAMES: Record<GameType, { mn: string; rule: string; cls: string }> = {
  RPS: { mn: "Чулуу, даавуу, хайч", rule: "Хоёулаа нууцаар сонгоно. Хоёр гар зэрэг нээгдэнэ.", cls: "bg-neon-pink text-[#22000E]" },
  TTT: { mn: "X ба O", rule: "Ээлжилж тавина. Гурвыг эгнүүлсэн нь ялна.", cls: "bg-neon-blue text-[#00202A]" },
  COIN_FLIP: { mn: "Зоос шидэх", rule: "Дуудсан хүн талаа сонгоод шиднэ.", cls: "bg-neon-gold text-[#241800]" },
};

export function GameIcon({ type, size = 20, className }: { type: GameType; size?: number; className?: string }) {
  const Icon = type === "RPS" ? Scissors : type === "TTT" ? Grid3x3 : CircleDollarSign;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
