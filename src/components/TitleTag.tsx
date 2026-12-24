import { titleLook, type Rarity } from "@/lib/shop-catalog";

const LOOK: Record<Rarity, string> = {
  COMMON: "bg-[#3B3656] text-white",
  RARE: "bg-[#0E3A4C] text-[#8FE9FF]",
  EPIC: "bg-[#35236B] text-[#D9CBFF]",
  LEGENDARY: "foil bg-[#FFC83D] text-[#2B1B00]",
};

/** A title the way others see it. The colour tells how rare it is. */
export default function TitleTag({ title, size = "sm", className = "" }: { title: string; size?: "sm" | "lg"; className?: string }) {
  const { rarity, emoji } = titleLook(title);
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-lg font-bold leading-tight ${size === "lg" ? "px-3 py-1.5 text-[15px]" : "px-1.5 py-0.5 text-xs"} ${LOOK[rarity]} ${className}`}
    >
      {emoji && <span aria-hidden="true">{emoji}</span>}
      <span className="truncate">{title}</span>
    </span>
  );
}
