import { Coins, Zap } from "lucide-react";

/** One reward, set with a slider whose limit depends on the difficulty. */
export default function RewardSlider({ kind, value, min, max, onChange }: { kind: "xp" | "coins"; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const xp = kind === "xp";
  return (
    <label className="block">
      <span className="flex items-center justify-between font-semibold">
        <span className="inline-flex items-center gap-1.5">
          {xp ? <Zap size={17} fill="currentColor" className="text-volt" aria-hidden="true" /> : <Coins size={17} className="text-neon-gold" aria-hidden="true" />}
          {xp ? "XP" : "Coin"}
        </span>
        <span className="font-display text-lg font-bold tnum">{value}<span className="ml-1 text-sm font-medium text-muted-foreground">/ {max}</span></span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={xp ? "XP" : "Coin"}
        className={`h-11 w-full cursor-pointer ${xp ? "accent-volt" : "accent-neon-gold"}`}
      />
    </label>
  );
}
