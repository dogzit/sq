import {
  Bell, Brain, CalendarHeart, Dumbbell, Gamepad2, Gift, Heart, Home, Images, LifeBuoy, Map as MapIcon, Medal, PartyPopper,
  Search, Shield, ShoppingBag, Tent, Trophy, User, Users, UsersRound, Zap, type LucideIcon,
} from "lucide-react";

export interface Place {
  href: string;
  label: string;
  icon: LucideIcon;
}

const HOME: Place = { href: "/dashboard", label: "Нүүр", icon: Home };
const QUESTS: Place = { href: "/quests", label: "Quest", icon: Zap };
const TEAM: Place = { href: "/lobbies", label: "Баг", icon: Users };
const ME: Place = { href: "/profile", label: "Би", icon: User };
const FRIENDS: Place = { href: "/feed", label: "Найзууд", icon: UsersRound };
const PAIR: Place = { href: "/pair", label: "Хос", icon: Heart };
const NEWS: Place = { href: "/notifications", label: "Мэдэгдэл", icon: Bell };
const RANKING: Place = { href: "/leaderboard", label: "Чансаа", icon: Trophy };
const MEDALS: Place = { href: "/achievements", label: "Медаль", icon: Medal };
const SHOP: Place = { href: "/shop", label: "Дэлгүүр", icon: ShoppingBag };
const MAP: Place = { href: "/map", label: "Газрын зураг", icon: MapIcon };
const GAMES: Place = { href: "/games", label: "Тоглоом", icon: Gamepad2 };
const SECRET: Place = { href: "/secret", label: "Нууц найз", icon: Gift };
const TRIVIA: Place = { href: "/trivia", label: "Асуулт", icon: Brain };
const MEMORIES: Place = { href: "/albums", label: "Дурсамж", icon: Images };
const PUSHUPS: Place = { href: "/pushups", label: "Суниалт", icon: Dumbbell };
const REST: Place = { href: "/safe-mode", label: "Амралт", icon: Tent };
const HOLIDAYS: Place = { href: "/holidays", label: "Баяр", icon: CalendarHeart };
const PEOPLE: Place = { href: "/users", label: "Хүн хайх", icon: Search };
const HELP: Place = { href: "/help", label: "Тусламж", icon: LifeBuoy };

/** Only while there is an event */
export const EVENT: Place = { href: "/event", label: "Event", icon: PartyPopper };
/** Only for admins */
export const ADMIN: Place = { href: "/admin", label: "Админ", icon: Shield };

/** The bar at the bottom of a phone, and what its middle button opens */
export const TABS = [HOME, QUESTS, TEAM, ME];
export const PLACES = [FRIENDS, PAIR, RANKING, MEDALS, SHOP, MAP, GAMES, SECRET, TRIVIA, MEMORIES, PUSHUPS, HOLIDAYS, REST, PEOPLE, HELP];

/** The menu at the side of a computer screen, where everything has room */
export const SIDE_MAIN = [HOME, QUESTS, TEAM, FRIENDS, PAIR, NEWS];
export const SIDE_GROUPS = [
  { title: "Тоглох", places: [GAMES, SECRET, TRIVIA, PUSHUPS, MAP] },
  { title: "Цуглуулга", places: [RANKING, MEDALS, MEMORIES, SHOP] },
  { title: "Бусад", places: [HOLIDAYS, PEOPLE, REST, HELP] },
];

/** On a computer these pages are one click away, so they need no arrow back */
export const inSideMenu = (pathname: string) => [...SIDE_MAIN, ...SIDE_GROUPS.flatMap((g) => g.places), EVENT, ME].some((p) => p.href === pathname);
