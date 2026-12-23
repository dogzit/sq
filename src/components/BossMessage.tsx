import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import type { BossId } from "@/lib/bosses";

/** A full screen with one boss and one message: errors, wrong links, no network. */
export default function BossMessage({ boss, beaten, title, text, children }: { boss: BossId; beaten?: boolean; title: string; text: string; children?: React.ReactNode }) {
  return (
    <CityScene className="flex min-h-dvh flex-col items-center justify-end px-5 pb-[calc(3rem+env(safe-area-inset-bottom))] text-center">
      <Boss id={boss} mood={beaten ? "defeated" : "idle"} className="h-56 w-56" />
      <div className="mt-6 w-full max-w-sm rounded-3xl bg-[#0B0A12] p-6 text-white">
        <h1 className="font-display text-2xl font-black leading-tight">{title}</h1>
        <p className="mt-2 leading-relaxed text-[#CFCBE0]">{text}</p>
        {children && <div className="mt-6 grid gap-3">{children}</div>}
      </div>
    </CityScene>
  );
}
