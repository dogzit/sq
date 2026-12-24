import type { LobbyKind } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { addReward, awardQuestXP, type Tx } from "@/lib/economy";
import { checkAchievements } from "@/lib/achievements";
import { cityGrew } from "@/lib/city";
import { announceBossDefeat } from "@/lib/boss";
import { grantEventRewards } from "@/lib/event-quests";
import { eventById } from "@/lib/events";
import { inviteKept } from "@/lib/invites";
import { createNotification } from "@/lib/notifications";
import { keepAlive } from "@/lib/keep-alive";
import { deleteMedia, listSubmissionMedia } from "@/lib/user-media";

const HOUR = 60 * 60 * 1000;
/** When the vote on a new photo ends. A date or a family has one voter, who may be at school, at work or asleep. */
export const voteEnd = (quest: { pairId: string | null; lobby?: { kind: LobbyKind } | null }) =>
  new Date(Date.now() + (quest.pairId || quest.lobby?.kind === "FAMILY" ? 24 : 3) * HOUR);

/**
 * One more photo after the others said no, while the quest is open.
 * A photo that an admin rejected has no deadline, and that verdict is final.
 */
export function canRetry(
  sub: { vetoStatus: string; vetoDeadline: Date | null; retried: boolean },
  quest: { status: string; expiresAt: Date },
  now = new Date(),
): boolean {
  return sub.vetoStatus === "REJECTED" && !!sub.vetoDeadline && !sub.retried && quest.status === "ACTIVE" && quest.expiresAt > now;
}

type Status = "PENDING" | "APPROVED" | "REJECTED";
type Outcome = {
  submissionId: string;
  userId: string;
  questId: string;
  questType: string;
  lobbyId: string | null;
  /** Set when the quest belongs to an event, where finished quests add up to a reward */
  eventId: string | null;
  personal: boolean;
  /** A good deed lights a window in the city of everybody (city-rules.ts) */
  kind: boolean;
  /** Base XP of the quest, which is also the damage it does to the lobby's boss. */
  questXp: number;
  /** The quest is still open, so a rejected photo may be replaced once. */
  retry: boolean;
  status: Status;
  /** False when the submission already had this status. */
  changed: boolean;
  xpAwarded: number;
  coinsAwarded: number;
  newLevel?: number;
  newStreak?: number;
};

/** Lock one submission until the transaction ends, so verdicts cannot race each other. */
export async function lockSubmission(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "QuestSubmission" WHERE "id" = ${id} FOR UPDATE`;
  return tx.questSubmission.findUnique({ where: { id }, include: { quest: { include: { lobby: { select: { kind: true } } } } } });
}

type Locked = NonNullable<Awaited<ReturnType<typeof lockSubmission>>>;

const deadlineOf = (opts: { vetoDeadline?: Date | null }) => (opts.vetoDeadline === undefined ? {} : { vetoDeadline: opts.vetoDeadline });

/**
 * Move a locked submission to a new status. Rewards follow the status:
 * entering APPROVED pays them once, leaving APPROVED takes the same amount back.
 */
export async function applyVerdict(
  tx: Tx,
  sub: Locked,
  status: Status,
  opts: { xpPercentage?: number; vetoDeadline?: Date | null } = {},
): Promise<Outcome> {
  const base = {
    submissionId: sub.id,
    userId: sub.userId,
    questId: sub.questId,
    questType: sub.quest.questType,
    lobbyId: sub.quest.lobbyId,
    eventId: sub.quest.eventId,
    personal: !!sub.quest.forUserId,
    kind: sub.quest.pillar === "KIND",
    questXp: sub.quest.xpReward,
    retry: canRetry({ ...sub, vetoStatus: status, ...deadlineOf(opts) }, sub.quest),
    status,
  };
  const deadline = deadlineOf(opts);

  if (sub.vetoStatus === status) {
    if (opts.vetoDeadline !== undefined) {
      await tx.questSubmission.update({ where: { id: sub.id }, data: deadline });
    }
    return { ...base, changed: false, xpAwarded: sub.xpAwarded, coinsAwarded: sub.coinsAwarded };
  }

  if (sub.vetoStatus === "APPROVED") await revertReward(tx, sub);

  const award =
    status === "APPROVED"
      ? await awardQuestXP(tx, {
          userId: sub.userId,
          quest: sub.quest,
          xpPercentage: opts.xpPercentage,
        })
      : null;
  const paid = { xpAwarded: award?.xpAwarded ?? 0, coinsAwarded: award?.coinsAwarded ?? 0 };

  await tx.questSubmission.update({
    where: { id: sub.id },
    data: { vetoStatus: status, ...paid, ...deadline },
  });

  return { ...base, changed: true, ...paid, newLevel: award?.newLevel, newStreak: award?.newStreak };
}

/** Take back what an approved submission paid. The streak stays as it is. */
export async function revertReward(tx: Tx, sub: Locked): Promise<void> {
  if (sub.xpAwarded === 0 && sub.coinsAwarded === 0) return;
  await addReward(tx, sub.userId, { xp: -sub.xpAwarded, coins: -sub.coinsAwarded });
  if (sub.quest.lobbyId) {
    // Somebody who left and came back starts from zero again, so this must not go below it
    await tx.$executeRaw`
      UPDATE "LobbyMember" SET "xpInLobby" = GREATEST(0, "xpInLobby" - ${sub.xpAwarded}::int)
      WHERE "userId" = ${sub.userId} AND "lobbyId" = ${sub.quest.lobbyId}`;
  }
}

/** Notifications and achievements for a finished verdict. Call after the transaction commits. */
export function announceVerdict(outcome: Outcome): void {
  if (!outcome.changed || outcome.status === "PENDING") return;
  const { submissionId, questId, userId, xpAwarded, coinsAwarded, lobbyId } = outcome;

  if (outcome.status === "REJECTED") {
    keepAlive(
      createNotification({
        userId,
        type: "submission_rejected",
        title: "Quest татгалзагдлаа",
        body: outcome.retry ? "Нотолгоог чинь хүлээж авсангүй. Нэг удаа шинэ зураг илгээж болно" : "Нотолгоог чинь хүлээж авсангүй. Дараагийн quest дээр амжилт!",
        metadata: { submissionId, questId },
      }),
    );
    return;
  }

  const body = lobbyId
    ? `Босс ${outcome.questXp} цохилт авлаа. +${xpAwarded} XP, +${coinsAwarded} coin`
    : outcome.personal
      ? "Энэ чинийх байлаа. Маргааш ч бас нэгийг хий"
      : `+${xpAwarded} XP, +${coinsAwarded} coin`;
  keepAlive(
    createNotification({
      userId,
      type: "submission_approved",
      title: "Quest батлагдлаа!",
      body: outcome.kind ? `${body}. Гэрэлт хотод чиний цонх аслаа` : body,
      metadata: {
        submissionId,
        questId,
        xpAwarded,
        coinsAwarded,
        ...(lobbyId ? { lobbyId, damage: outcome.questXp } : {}),
        ...(outcome.kind ? { window: true } : {}),
      },
    }),
  );
  if (lobbyId) {
    keepAlive(announceBossDefeat(lobbyId));
    keepAlive(inviteKept(userId));
  }
  const event = eventById(outcome.eventId);
  if (event) keepAlive(grantEventRewards(userId, event));
  if (outcome.kind) keepAlive(cityGrew(userId));
  keepAlive(
    checkAchievements(userId, {
      questCompleted: true,
      isEmergencyQuest: outcome.questType === "EMERGENCY",
      newLevel: outcome.newLevel,
      newStreak: outcome.newStreak,
    }),
  );
}

/** Share of the reward once the vote window closes without a majority. */
export function expiredVotePercentage(approveCount: number, rejectCount: number): number {
  if (approveCount + rejectCount === 0) return 0.4;
  return rejectCount > approveCount ? 0 : 0.5;
}

/** Settle submissions whose vote window has closed. Safe to run at the same time as votes. */
export async function resolveExpiredSubmissions(
  { lobbyIds, pairId, ...scope }: { questId?: string; userId?: string; lobbyIds?: string[]; pairId?: string } = {},
  limit = 25,
): Promise<number> {
  const due = await prisma.questSubmission.findMany({
    where: { ...scope, ...(lobbyIds && { quest: { lobbyId: { in: lobbyIds } } }), ...(pairId && { quest: { pairId } }), vetoStatus: "PENDING", vetoDeadline: { lt: new Date() } },
    select: { id: true },
    orderBy: { vetoDeadline: "asc" },
    take: limit,
  });

  let settled = 0;
  for (const { id } of due) {
    const outcome = await prisma.$transaction(async (tx) => {
      const sub = await lockSubmission(tx, id);
      if (!sub || sub.vetoStatus !== "PENDING") return null;
      if (!sub.vetoDeadline || sub.vetoDeadline >= new Date()) return null;
      const pct = expiredVotePercentage(sub.approveCount, sub.rejectCount);
      return applyVerdict(tx, sub, pct === 0 ? "REJECTED" : "APPROVED", { xpPercentage: pct });
    });
    if (outcome) {
      announceVerdict(outcome);
      settled++;
    }
  }
  return settled;
}

/** However big the group is, this many votes are enough */
const ENOUGH_VOTES = 3;

/** Status a submission has while its vote window is open. A tie decides nothing: it waits for more votes or for the end. */
export function statusFromVotes(
  votes: { approveCount: number; rejectCount: number },
  eligibleVoters: number,
): Status {
  const threshold = Math.min(ENOUGH_VOTES, Math.ceil(Math.max(eligibleVoters, 1) / 2));
  if (votes.approveCount + votes.rejectCount < threshold) return "PENDING";
  if (votes.approveCount === votes.rejectCount) return "PENDING";
  return votes.approveCount > votes.rejectCount ? "APPROVED" : "REJECTED";
}

/** An admin, or the leader of a class, takes a photo down. It frees the quest for a new one, so its reward goes back too. */
export async function deleteSubmission(id: string): Promise<boolean> {
  const media = await listSubmissionMedia({ id });
  const deleted = await prisma.$transaction(async (tx) => {
    const sub = await lockSubmission(tx, id);
    if (!sub) return false;
    if (sub.vetoStatus === "APPROVED") await revertReward(tx, sub);
    await tx.albumPhoto.deleteMany({ where: { submissionId: id } });
    await tx.questSubmission.delete({ where: { id } });
    return true;
  });
  if (deleted) keepAlive(deleteMedia(media));
  return deleted;
}
