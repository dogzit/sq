/** Every medal. `prisma/seed.ts` writes this list to the database, `src/lib/achievements.ts` decides who gets one. */
export interface Medal {
  key: string;
  name: string;
  description: string;
  iconEmoji: string;
  coinReward: number;
  xpReward?: number;
  rarity: "COMMON" | "RARE" | "EPIC" | "LEGENDARY";
}

export const MEDALS: Medal[] = [
  { key: "profile_complete", name: "Бүрэн профайл", description: "Сонирхол, танилцуулгаа бөглө", iconEmoji: "🪪", xpReward: 50, coinReward: 30, rarity: "COMMON" },
  { key: "first_quest", name: "Анхны алхам", description: "Анхны quest-ээ биелүүл", iconEmoji: "🎯", coinReward: 50, rarity: "COMMON" },
  { key: "quests_10", name: "Арав дахь", description: "10 quest биелүүл", iconEmoji: "🥾", coinReward: 100, rarity: "RARE" },
  { key: "quests_50", name: "Зогсоогүй", description: "50 quest биелүүл", iconEmoji: "🏔️", coinReward: 400, rarity: "EPIC" },
  { key: "quests_200", name: "Домог", description: "200 quest биелүүл", iconEmoji: "🗿", coinReward: 1500, rarity: "LEGENDARY" },
  { key: "all_pillars", name: "Таван зүг", description: "Таван чиглэл бүрээс нэг quest биелүүл", iconEmoji: "🧭", coinReward: 100, rarity: "RARE" },
  { key: "kind_10", name: "Сайхан сэтгэл", description: "Тус хүргэх чиглэлийн 10 quest биелүүл", iconEmoji: "💗", coinReward: 200, rarity: "EPIC" },
  { key: "emergency", name: "Яаралтай баатар", description: "Яаралтай quest биелүүл", iconEmoji: "🚨", coinReward: 100, rarity: "RARE" },
  { key: "boss_1", name: "Анхны ялалт", description: "Багтайгаа нэг босс ял", iconEmoji: "⚔️", coinReward: 50, rarity: "COMMON" },
  { key: "boss_4", name: "Босс цуглуулагч", description: "Дөрвөн босс ял", iconEmoji: "👾", coinReward: 250, rarity: "EPIC" },
  { key: "streak_7", name: "Азтай долоо", description: "7 хоног дараалан ир", iconEmoji: "🔥", coinReward: 100, rarity: "COMMON" },
  { key: "streak_30", name: "Сарын дайчин", description: "30 хоног дараалан ир", iconEmoji: "💎", coinReward: 500, rarity: "EPIC" },
  { key: "level_10", name: "10-р түвшин", description: "10-р түвшинд хүр", iconEmoji: "⭐", coinReward: 200, rarity: "RARE" },
  { key: "friends_5", name: "Таван найз", description: "5 хүнтэй найз бол", iconEmoji: "🫂", coinReward: 50, rarity: "COMMON" },
  { key: "social_3", name: "Нийтэч", description: "Нэгэн зэрэг 3 багт бай", iconEmoji: "🦋", coinReward: 75, rarity: "RARE" },
  { key: "voter_10", name: "Саналч", description: "Найзуудынхаа зурагт 10 санал өг", iconEmoji: "🗳️", coinReward: 50, rarity: "COMMON" },
  { key: "voter_50", name: "Шүүгч", description: "Найзуудынхаа зурагт 50 санал өг", iconEmoji: "⚖️", coinReward: 200, rarity: "RARE" },
  { key: "trivia_perfect", name: "Мэдлэгийн хаан", description: "10 асуултад зөв хариул", iconEmoji: "🧠", coinReward: 100, rarity: "RARE" },
  { key: "author", name: "Зохиогч", description: "Өөрөө зохиосон quest эсвэл асуултаа батлуул", iconEmoji: "✍️", coinReward: 100, rarity: "RARE" },
  { key: "game_wins_5", name: "Тоглоомчин", description: "Найзаа 5 удаа ял", iconEmoji: "🎮", coinReward: 100, rarity: "RARE" },
  { key: "big_spender", name: "Гар татдаггүй", description: "Дэлгүүрт нийт 1000 coin зарцуул", iconEmoji: "💰", coinReward: 100, rarity: "RARE" },
];
