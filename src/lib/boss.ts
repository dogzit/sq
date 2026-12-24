import type { LobbyKind } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { bossOfWeek } from "@/lib/bosses";
import { addReward } from "@/lib/economy";
import { notifyLobbyMembers } from "@/lib/notifications";
import { dressBoss } from "@/lib/plans";
import { isActive } from "@/lib/plus";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";

/** In a class many only look on at first, so everybody has to do half as much as in a team of friends */
const HP_PER_MEMBER = { TEAM: 300, FAMILY: 300, CLASSROOM: 150 };
const MIN_HP = 600;
export const BOSS_REWARD = { xp: 60, coins: 60 };

export function bossMaxHp(members: number, kind: LobbyKind = "TEAM"): number {
  return Math.max(MIN_HP, members * HP_PER_MEMBER[kind]);
}

/** Only people who were there when the week began make the boss stronger. A new friend never heals it. */
export const strength = ({ kind, members }: { kind: LobbyKind; members: { joinedAt: Date }[] }, start: Date) => bossMaxHp(members.filter((m) => m.joinedAt < start).length, kind);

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
        kind: true,
        passUntil: true,
        bossLook: true,
        members: {
          select: {
            userId: true,
            characterClass: true,
            joinedAt: true,
            user: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
          },
          orderBy: { joinedAt: "asc" },
        },
      },
    }),
    prisma.questSubmission.findMany({
      where: { vetoStatus: "APPROVED", createdAt: { gte: start, lt: end }, quest: { lobbyId } },
      select: { userId: true, quest: { select: { xpReward: true, minutes: true } } },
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
  const maxHp = strength(lobby, start);
  const defeated = damage >= maxHp;
  return {
    lobby: { id: lobby.id, name: lobby.name },
    boss: dressBoss(bossOfWeek(week), isActive(lobby.passUntil) ? lobby.bossLook : null),
    week,
    endsAt: end,
    maxHp,
    hp: Math.max(0, maxHp - damage),
    hits: hits.length,
    /** Planned minutes of those quests added up */
    minutes: hits.reduce((sum, h) => sum + h.quest.minutes, 0),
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

/** A reward of last week that this player has earned and not taken yet. */
export async function unclaimedBoss(lobbyId: string, userId: string, now = new Date()) {
  const { start } = weekBounds(mongoliaWeekKey(now));
  const last = await getBoss(lobbyId, userId, new Date(start.getTime() - 1));
  return last?.canClaim ? { week: last.week, name: last.boss.name, reward: last.reward } : null;
}

/** Tell the lobby once a week that the boss is beaten. Runs after every approved lobby quest. */
export async function announceBossDefeat(lobbyId: string): Promise<void> {
  const week = mongoliaWeekKey();
  const { start, end } = weekBounds(week);
  const [lobby, hits] = await Promise.all([
    prisma.lobby.findUnique({ where: { id: lobbyId }, select: { kind: true, passUntil: true, bossLook: true, members: { select: { joinedAt: true } } } }),
    prisma.questSubmission.findMany({
      where: { vetoStatus: "APPROVED", createdAt: { gte: start, lt: end }, quest: { lobbyId } },
      select: { quest: { select: { xpReward: true } } },
    }),
  ]);
  const total = hits.reduce((sum, h) => sum + h.quest.xpReward, 0);
  if (!lobby || total < strength(lobby, start)) return;
  // Several photos can be approved in the same moment. Only one of them gets to write the week.
  const { count } = await prisma.lobby.updateMany({
    where: { id: lobbyId, OR: [{ bossBeatenWeek: null }, { bossBeatenWeek: { not: week } }] },
    data: { bossBeatenWeek: week },
  });
  if (count === 0) return;
  const boss = dressBoss(bossOfWeek(week), isActive(lobby.passUntil) ? lobby.bossLook : null);
  await notifyLobbyMembers({
    lobbyId,
    type: "boss_defeated",
    title: `${boss.name} уналаа!`,
    body: "Баг чинь энэ долоо хоногийн боссыг яллаа. Шагналаа аваарай",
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
