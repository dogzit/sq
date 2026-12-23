import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { createNotification } from "@/lib/notifications";
import { pushToUsers } from "@/lib/realtime";

export type GameTypeStr = "RPS" | "TTT" | "COIN_FLIP";

export const GAME_LABELS: Record<GameTypeStr, string> = {
  RPS: "Чулуу-Цаас-Хайч",
  TTT: "Tic-Tac-Toe",
  COIN_FLIP: "Зоос шидэх",
};

export const MIN_BET = 5;
export const MAX_BET = 5000;

/** An unfinished match is cancelled and refunded this long after it started. */
export const MATCH_TIMEOUT_MS = 24 * 60 * 60 * 1000;

/** Reserve both players' bet by deducting from balances. Throws if insufficient. */
export async function escrowBet(tx: Tx, hostId: string, guestId: string, bet: number) {
  // Conditional updates: a balance can never go below zero, even with parallel spending.
  const charge = (id: string) =>
    tx.user.updateMany({
      where: { id, coins: { gte: bet } },
      data: { coins: { decrement: bet } },
    });
  if ((await charge(hostId)).count === 0) throw new Error("HOST_INSUFFICIENT");
  if ((await charge(guestId)).count === 0) throw new Error("GUEST_INSUFFICIENT");
}

/** Refund both players (used for cancel / draw). */
export async function refundBet(
  tx: Tx,
  hostId: string,
  guestId: string,
  bet: number
) {
  await Promise.all([
    tx.user.update({ where: { id: hostId }, data: { coins: { increment: bet } } }),
    tx.user.update({ where: { id: guestId }, data: { coins: { increment: bet } } }),
  ]);
}

/** Pay the pot (2 × bet) to winner. */
export async function payoutWinner(
  tx: Tx,
  winnerId: string,
  bet: number
) {
  await tx.user.update({
    where: { id: winnerId },
    data: { coins: { increment: bet * 2 } },
  });
}

/** Cancel and refund a user's matches that nobody finished in time. */
export async function expireStaleMatches(userId: string): Promise<void> {
  const stale = await prisma.gameMatch.findMany({
    where: {
      status: "ACTIVE",
      startedAt: { lt: new Date(Date.now() - MATCH_TIMEOUT_MS) },
      OR: [{ hostId: userId }, { guestId: userId }],
    },
    select: { id: true, hostId: true, guestId: true, betAmount: true },
  });

  for (const m of stale) {
    const refunded = await prisma.$transaction(async (tx) => {
      const flip = await tx.gameMatch.updateMany({
        where: { id: m.id, status: "ACTIVE" },
        data: { status: "CANCELLED", endedAt: new Date() },
      });
      if (flip.count === 0) return false;
      await refundBet(tx, m.hostId, m.guestId, m.betAmount);
      return true;
    });
    if (!refunded) continue;

    const players = [m.hostId, m.guestId];
    pushToUsers(players, "coins:changed", {});
    for (const id of players) {
      createNotification({
        userId: id,
        type: "game_ended",
        title: "⌛ Тоглолт цуцлагдлаа",
        body: `24 цагт дуусаагүй тул ${m.betAmount} 🪙 буцаан олголоо`,
        metadata: { matchId: m.id },
      }).catch(() => {});
    }
  }
}

/** Check ACCEPTED friendship between two users (either direction). */
export async function areFriends(aId: string, bId: string): Promise<boolean> {
  const f = await prisma.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { requesterId: aId, addresseeId: bId },
        { requesterId: bId, addresseeId: aId },
      ],
    },
    select: { id: true },
  });
  return !!f;
}
