import { Camera, Clock3, Flag, Gauge, Medal, Megaphone, MessageCircleQuestion, PencilLine, ShoppingBag, Sparkles, Swords, UserRound, Users, Zap, type LucideIcon } from "lucide-react";
import type { AdminStats } from "./types";

type NavItem = { href: string; label: string; icon: LucideIcon; count?: (s: AdminStats) => number };

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Самбар", icon: Gauge },
  { href: "/admin/reports", label: "Гомдол", icon: Flag, count: (s) => s.openReportCount },
  { href: "/admin/submissions", label: "Зураг", icon: Camera, count: (s) => s.pendingSubmissionCount },
  { href: "/admin/quest-templates", label: "Санал болгосон quest", icon: PencilLine, count: (s) => s.pendingQuestTemplateCount },
  { href: "/admin/trivia", label: "Trivia", icon: MessageCircleQuestion, count: (s) => s.pendingTriviaCount },
  { href: "/admin/quests", label: "Идэвхтэй quest", icon: Zap },
  { href: "/admin/users", label: "Хүмүүс", icon: UserRound },
  { href: "/admin/lobbies", label: "Баг, анги", icon: Users, count: (s) => s.classRequestCount },
  { href: "/admin/contests", label: "Тэмцээн", icon: Swords },
  { href: "/admin/shop", label: "Дэлгүүр", icon: ShoppingBag },
  { href: "/admin/achievements", label: "Шагнал", icon: Medal },
  { href: "/admin/effects", label: "Ид шид", icon: Sparkles },
  { href: "/admin/broadcast", label: "Мэдэгдэл илгээх", icon: Megaphone },
  { href: "/admin/crons", label: "Автомат ажил", icon: Clock3 },
];

export function isActive(href: string, pathname: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}
