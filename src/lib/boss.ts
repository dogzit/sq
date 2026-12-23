import { prisma } from "@/lib/db";
import { bossOfWeek } from "@/lib/bosses";
import { addReward } from "@/lib/economy";
import { notifyLobbyMembers } from "@/lib/notifications";
import { dressBoss } from "@/lib/plans";
import { isActive } from "@/lib/plus";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";

const HP_PER_MEMBER = 300;
const MIN_HP = 600;
export const BOSS_REWARD = { xp: 60, coins: 60 };

export function bossMaxHp(members: number): number {
  return Math.max(MIN_HP, members * HP_PER_MEMBER);
}

/**
 * The lobby's boss this week. Damage is the base XP of lobby quests that friends approved,
 * so it always matches the submissions and buffs cannot change it.
 */
export async function getBoss(lobbyId: string, userId: string, now = new Date()) {
  const week = mongoliaWeekKey(now);
  const { start, end } = weekBounds(week);
  const [lobby, hits, claim] = await Promise.all([
    prisma.lobby.findUnique({
      where: { id: lobbyId },
      select: {
        id: true,
        name: true,
        passUntil: true,
        bossLook: true,
        members: {
          select: {
            userId: true,
            characterClass: true,
            user: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
          },
          orderBy: { joinedAt: "asc" },
        },
      },
    }),
    prisma.questSubmission.findMany({
      where: { vetoStatus: "APPROVED", createdAt: { gte: start, lt: end }, quest: { lobbyId } },
      select: { userId: true, quest: { select: { xpReward: true } } },
    }),
    prisma.bossClaim.findUnique({
      where: { userId_lobbyId_week: { userId, lobbyId, week } },
      select: { id: true },
    }),
  ]);
  if (!lobby) return null;

  const byUser = new Map<string, number>();
  let damage = 0;
  for (const h of hits) {
    damage += h.quest.xpReward;
    byUser.set(h.userId, (byUser.get(h.userId) ?? 0) + h.quest.xpReward);
  }
  const maxHp = bossMaxHp(lobby.members.length);
  const defeated = damage >= maxHp;
  return {
    lobby: { id: lobby.id, name: lobby.name },
    boss: dressBoss(bossOfWeek(week), isActive(lobby.passUntil) ? lobby.bossLook : null),
    week,
    endsAt: end,
    maxHp,
    hp: Math.max(0, maxHp - damage),
    hits: hits.length,
    defeated,
    myDamage: byUser.get(userId) ?? 0,
    claimed: !!claim,
    canClaim: defeated && !claim && (byUser.get(userId) ?? 0) > 0,
    reward: BOSS_REWARD,
    party: lobby.members
      .map((m) => ({ ...m.user, characterClass: m.characterClass, damage: byUser.get(m.userId) ?? 0 }))
      .sort((a, b) => b.damage - a.damage),
  };
}

export type BossState = NonNullable<Awaited<ReturnType<typeof getBoss>>>;

/** Tell the lobby when the last hit of `damage` took the boss from alive to beaten. */
export async function announceBossDefeat(lobbyId: string, damage: number): Promise<void> {
  const week = mongoliaWeekKey();
  const { start, end } = weekBounds(week);
  const [lobby, members, hits] = await Promise.all([
    prisma.lobby.findUnique({ where: { id: lobbyId }, select: { passUntil: true, bossLook: true } }),
    prisma.lobbyMember.count({ where: { lobbyId } }),
    prisma.questSubmission.findMany({
      where: { vetoStatus: "APPROVED", createdAt: { gte: start, lt: end }, quest: { lobbyId } },
      select: { quest: { select: { xpReward: true } } },
    }),
  ]);
  const total = hits.reduce((sum, h) => sum + h.quest.xpReward, 0);
  const maxHp = bossMaxHp(members);
  if (total < maxHp || total - damage >= maxHp) return;
  const boss = dressBoss(bossOfWeek(week), lobby && isActive(lobby.passUntil) ? lobby.bossLook : null);
  await notifyLobbyMembers({
    lobbyId,
    type: "boss_defeated",
    title: `${boss.name} уналаа!`,
    body: "Баг чинь энэ долоо хоногийн boss-ыг яллаа. Шагналаа аваарай",
    metadata: { lobbyId, week },
  });
}

/** Pay the reward once per person, lobby and week. Returns false when it was already taken. */
export async function claimBoss(lobbyId: string, userId: string, week: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.bossClaim.createMany({
      data: { lobbyId, userId, week },
      skipDuplicates: true,
    });
    if (count === 0) return false;
    await addReward(tx, userId, BOSS_REWARD);
    return true;
  });
}
