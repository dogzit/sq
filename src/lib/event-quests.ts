import { rewardFor } from "@/lib/ai-quest";
import { prisma } from "@/lib/db";
import { eventBounds, type GameEvent } from "@/lib/events";
import { keepAlive } from "@/lib/keep-alive";
import { createNotification } from "@/lib/notifications";

/**
 * Write the quests of an event: one set for each of these teams, or the set for everybody without a team.
 * The ids are fixed, so many people can call this at the same moment and get one set.
 */
export async function ensureEventQuests(event: GameEvent, lobbyIds: string[]): Promise<void> {
  const owners = lobbyIds.length > 0 ? lobbyIds : [null];
  const found = await prisma.quest.count({ where: { eventId: event.id, lobbyId: lobbyIds.length > 0 ? { in: lobbyIds } : null } });
  if (found >= owners.length * event.quests.length) return;

  await prisma.quest.createMany({
    data: owners.flatMap((lobbyId) =>
      event.quests.map((q) => {
        const { xp, coins } = rewardFor(q.difficulty, q.minutes);
        // Like the public quests of every day: no friend checks the photo, so they pay half
        const share = lobbyId ? 1 : 0.5;
        return {
          id: `${event.id}-${q.key}-${lobbyId ?? "all"}`,
          title: q.title,
          description: q.description,
          pillar: q.pillar,
          difficulty: q.difficulty,
          minutes: q.minutes,
          bonusClass: q.bonusClass === "NONE" ? null : q.bonusClass,
          xpReward: Math.round(xp * share),
          coinReward: Math.round(coins * share),
          questType: "DAILY" as const,
          status: "ACTIVE" as const,
          expiresAt: eventBounds(event).end,
          lobbyId,
          eventId: event.id,
          ideaId: q.key,
        };
      }),
    ),
    skipDuplicates: true,
  });
}

/**
 * Somebody in two teams has every quest of the event twice. One of each is enough,
 * unless they sent a photo there or a friend waits for their vote.
 */
export function withoutDoubles<T extends { eventId: string | null; ideaId: string | null; submissions: unknown[]; _count: { submissions: number } }>(quests: T[]): T[] {
  const seen = new Set(quests.filter((q) => q.eventId && q.submissions.length > 0).map((q) => q.ideaId));
  return quests.filter((q) => {
    if (!q.eventId || q.submissions.length > 0 || q._count.submissions > 0) return true;
    if (seen.has(q.ideaId)) return false;
    seen.add(q.ideaId);
    return true;
  });
}

type Status = "PENDING" | "APPROVED" | "REJECTED";
const RANK: Record<Status, number> = { APPROVED: 3, PENDING: 2, REJECTED: 1 };

/** Which quest this player opens for each idea of the event, and how far they are. */
export async function eventProgress(userId: string, event: GameEvent, lobbyIds: string[]) {
  const rows = await prisma.quest.findMany({
    where: { eventId: event.id, OR: [{ lobbyId: lobbyIds.length > 0 ? { in: lobbyIds } : null }, { submissions: { some: { userId } } }] },
    select: { id: true, ideaId: true, lobbyId: true, submissions: { where: { userId }, select: { vetoStatus: true } } },
  });
  const rank = (r: (typeof rows)[number]) => (r.submissions[0] ? RANK[r.submissions[0].vetoStatus] : 0);
  const quests = event.quests.map(({ key }) => {
    const [best] = rows
      .filter((r) => r.ideaId === key)
      .sort((a, b) => rank(b) - rank(a) || lobbyIds.indexOf(a.lobbyId ?? "") - lobbyIds.indexOf(b.lobbyId ?? ""));
    return { key, questId: best?.id ?? null, status: (best?.submissions[0]?.vetoStatus ?? null) as Status | null };
  });
  return { quests, done: quests.filter((q) => q.status === "APPROVED").length };
}

/** Give everything that this player has earned in the event and does not own yet. Safe to call often. */
export async function grantEventRewards(userId: string, event: GameEvent): Promise<void> {
  const done = await prisma.questSubmission.findMany({
    where: { userId, vetoStatus: "APPROVED", quest: { eventId: event.id } },
    select: { quest: { select: { ideaId: true } } },
  });
  const count = new Set(done.map((s) => s.quest.ideaId)).size;
  const earned = event.rewards.filter((r) => count >= r.need).map((r) => r.value);
  if (earned.length === 0 || (await prisma.userShopItem.count({ where: { userId, item: { value: { in: earned } } } })) >= earned.length) return;

  const won = await prisma.$transaction(async (tx) => {
    // Two approvals can come in the same second
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const items = await tx.shopItem.findMany({ where: { value: { in: earned }, purchases: { none: { userId } } } });
    await tx.userShopItem.createMany({ data: items.map((i) => ({ userId, shopItemId: i.id })) });
    return items;
  });
  for (const item of won) {
    keepAlive(
      createNotification({
        userId,
        type: "event_reward",
        title: `${item.iconEmoji} ${item.name} чинийх боллоо`,
        body: `${item.itemType === "TITLE" ? "Энэ цолыг" : "Энэ хүрээг"} зөвхөн «${event.name}» үеэр авна. Одоо зүүгээрэй!`,
        metadata: { eventId: event.id },
      }),
    );
  }
}
