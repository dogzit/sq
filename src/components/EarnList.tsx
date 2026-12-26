import Link from "next/link";
import { Brain, ChevronRight, Dumbbell, Gift, IdCard, Swords, ThumbsUp, UserPlus, Zap, type LucideIcon } from "lucide-react";

export type Way = { href: string; icon: LucideIcon; label: string; hint: string };

const QUEST: Way = { href: "/quests", icon: Zap, label: "Quest батлуулах", hint: "Хэдийг өгөхийг карт дээр нь бичсэн" };

/** The numbers are the ones of `economy.ts`, `medals.ts` and the boss. Change them here too. */
export const COIN_WAYS: Way[] = [
  QUEST,
  { href: "/dashboard", icon: Gift, label: "Өдрийн бэлэг", hint: "15-45 coin, нүүр хуудаснаас" },
  { href: "/lobbies", icon: Swords, label: "Босс ялах", hint: "Цохилт өгсөн гишүүн бүрд 60 coin" },
  { href: "/feed", icon: ThumbsUp, label: "Найзынхаа зургийг үнэлэх", hint: "Санал бүрд 2 coin" },
  { href: "/pushups", icon: Dumbbell, label: "Суниалт хийх", hint: "Нэг суниалт 2 coin" },
];

export const XP_WAYS: Way[] = [
  QUEST,
  { href: "/dashboard", icon: Gift, label: "Өдрийн бэлэг", hint: "8-26 XP, нүүр хуудаснаас" },
  { href: "/lobbies", icon: Swords, label: "Босс ялах", hint: "Цохилт өгсөн гишүүн бүрд 60 XP" },
  { href: "/trivia", icon: Brain, label: "Асуултад зөв хариулах", hint: "Зөв хариулт бүрд 10 XP" },
  { href: "/profile", icon: IdCard, label: "Профайлаа бөглөх", hint: "Сонирхол, танилцуулга. Нэг удаа 50 XP" },
];

/** In a team only the XP of its own quests counts. A class is joined with the code of the teacher. */
export function teamWays(lobby: { id: string; kind?: string }): Way[] {
  const href = `/lobbies/${lobby.id}`;
  const whose = lobby.kind === "CLASSROOM" ? "Ангийн" : lobby.kind === "FAMILY" ? "Гэр бүлийн" : "Багийн";
  const quest: Way = { href, icon: Zap, label: `${whose} quest хийх`, hint: `Энд зөвхөн ${whose.toLowerCase()} quest-ийн XP орно` };
  return lobby.kind === "CLASSROOM" ? [quest] : [quest, { href, icon: UserPlus, label: "Хүн урих", hint: `Код нь ${whose.toLowerCase()} хуудсан дээр бий` }];
}

/** Where coins or XP come from: one row for every way */
export default function EarnList({ ways, tone = "text-volt", className = "" }: { ways: Way[]; tone?: string; className?: string }) {
  return (
    <ul className={className}>
      {ways.map(({ href, icon: Icon, label, hint }) => (
        <li key={label}>
          <Link href={href} className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-secondary">
            <Icon size={21} className={`flex-shrink-0 ${tone}`} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold leading-tight">{label}</span>
              <span className="block text-[13px] leading-snug text-muted-foreground">{hint}</span>
            </span>
            <ChevronRight size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
