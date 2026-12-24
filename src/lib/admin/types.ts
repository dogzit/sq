import type {
  CharacterClass,
  QuestDifficulty,
  QuestType,
  QuestStatus,
  ShopItemType,
  ItemRarity,
  VetoStatus,
  MediaType,
  EffectType,
} from "@/generated/prisma/client";
import type { TeamKind } from "@/lib/classroom-rules";
import type { Pillar } from "@/lib/pillars";

export type AdminStats = {
  userCount: number;
  lobbyCount: number;
  questCount: number;
  submissionCount: number;
  shopItemCount: number;
  pendingTriviaCount: number;
  openReportCount: number;
  pendingSubmissionCount: number;
  pendingQuestTemplateCount: number;
  classRequestCount: number;
  activeQuestCount: number;
  last24hUserCount: number;
  last24hSubmissionCount: number;
};

export type AdminInboxUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

export type AdminInboxSubmission = {
  id: string;
  createdAt: string;
  mediaType: MediaType;
  user: AdminInboxUser;
  quest: { id: string; title: string } | null;
};

export type AdminInboxQuestTemplate = {
  id: string;
  title: string;
  createdAt: string;
  creator: AdminInboxUser;
};

export type AdminInboxTrivia = {
  id: string;
  question: string;
  createdAt: string;
  creator: AdminInboxUser;
};

/** A teacher who waits for an answer. `checkNote` says how to find out that the class is real. */
export type AdminClassRequest = {
  id: string;
  name: string;
  school: string;
  checkNote: string;
  updatedAt: string;
  owner: AdminInboxUser & { email: string };
};

export type AdminInbox = {
  classRequests: AdminClassRequest[];
  pendingSubmissions: AdminInboxSubmission[];
  pendingQuestTemplates: AdminInboxQuestTemplate[];
  pendingTrivia: AdminInboxTrivia[];
};

export type AdminUser = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  xp: number;
  coins: number;
  level: number;
  streak: number;
  createdAt: string;
  emailVerified: string | null;
  plusUntil: string | null;
};

export type AdminQuest = {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  difficulty: QuestDifficulty;
  questType: QuestType;
  isAiGenerated: boolean;
  bonusClass: CharacterClass | null;
  pillar: Pillar | null;
  status: QuestStatus;
  startsAt: string;
  expiresAt: string;
  lobbyId: string | null;
  createdAt: string;
  updatedAt: string;
  lobby: { name: string } | null;
  _count: { submissions: number };
};

export type AdminShopItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  itemType: ShopItemType;
  value: string;
  iconEmoji: string;
  rarity: ItemRarity;
  durationHours: number;
  createdAt: string;
  _count: { purchases: number };
};

export type AdminLobby = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  kind: TeamKind;
  school: string | null;
  approvedAt: string | null;
  passUntil: string | null;
  owner: { displayName: string; username: string };
  _count: { members: number; quests: number };
};

/** A class that an admin has approved, to choose from for a contest */
export type AdminClass = { id: string; name: string; school: string; members: number };

export type AdminContest = {
  id: string;
  title: string;
  first: string;
  last: string;
  finishedAt: string | null;
  classes: { name: string; school: string }[];
};

export type AdminData = {
  stats: AdminStats;
  inbox: AdminInbox;
  recentUsers: AdminUser[];
  activeQuests: AdminQuest[];
  shopItems: AdminShopItem[];
  lobbies: AdminLobby[];
  /** Names of the schools that already have a class, to write a new one the same way */
  schools: string[];
  classes: AdminClass[];
  contests: AdminContest[];
};

export type DeleteTargetType = "user" | "quest" | "shopItem" | "lobby" | "contest";

export type DeleteTarget = {
  type: DeleteTargetType;
  id: string;
  name: string;
};

export type UserUpdatePayload = {
  xp: number;
  coins: number;
  streak: number;
};

export type ShopItemPayload = {
  id?: string;
  name: string;
  description: string;
  price: number;
  itemType: ShopItemType;
  value: string;
  iconEmoji: string;
  durationHours: number;
};

export type QuestCreatePayload = {
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  difficulty: QuestDifficulty;
  questType: QuestType;
  lobbyId: string;
  bonusClass: CharacterClass | "NONE";
  pillar: Pillar;
  minutes: number;
  expiresInHours: number;
};

export type AdminSubmission = {
  id: string;
  mediaUrl: string;
  mediaType: MediaType;
  caption: string | null;
  vetoStatus: VetoStatus;
  vetoDeadline: string | null;
  approveCount: number;
  rejectCount: number;
  xpAwarded: number;
  coinsAwarded: number;
  createdAt: string;
  user: { id: string; username: string; displayName: string; avatarUrl: string | null };
  quest: { id: string; title: string };
};

export type AdminAchievement = {
  id: string;
  key: string;
  name: string;
  description: string;
  iconEmoji: string;
  xpReward: number;
  coinReward: number;
  rarity: ItemRarity;
  createdAt: string;
  _count: { unlocks: number };
};

export type AchievementPayload = {
  id?: string;
  key: string;
  name: string;
  description: string;
  iconEmoji: string;
  xpReward: number;
  coinReward: number;
  rarity: ItemRarity;
};

export type AdminEffect = {
  id: string;
  effectType: EffectType;
  multiplier: number;
  expiresAt: string;
  createdAt: string;
  caster: { id: string; username: string; displayName: string };
  target: { id: string; username: string; displayName: string };
};

export type BroadcastPayload = {
  title: string;
  body: string;
  lobbyId: string | null;
};
