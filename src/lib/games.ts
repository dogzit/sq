import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { checkAchievements } from "@/lib/achievements";
import { timeoutWinner, type GameState } from "@/lib/games-engine";
import { keepAlive } from "@/lib/keep-alive";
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

/** A match ends this long after the last move. */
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

/**
 * End a user's matches that stopped. The player everybody waits for loses, so nobody can escape a lost
 * game by leaving it. A match without any move is refunded.
 */
export async function expireStaleMatches(userId: string): Promise<void> {
  const limit = new Date(Date.now() - MATCH_TIMEOUT_MS);
  const stale = await prisma.gameMatch.findMany({
    where: {
      status: "ACTIVE",
      AND: [
        { OR: [{ lastMoveAt: { lt: limit } }, { lastMoveAt: null, startedAt: { lt: limit } }] },
        { OR: [{ hostId: userId }, { guestId: userId }] },
      ],
    },
    select: { id: true, hostId: true, guestId: true, betAmount: true, state: true, version: true },
  });

  for (const m of stale) {
    const state = m.state as GameState | null;
    const winnerId = state && timeoutWinner(state, m.hostId, m.guestId);
    const ended = await prisma.$transaction(async (tx) => {
      const flip = await tx.gameMatch.updateMany({
        where: { id: m.id, status: "ACTIVE", version: m.version },
        data: {
          endedAt: new Date(),
          version: { increment: 1 },
          ...(winnerId ? { status: "COMPLETED", winnerId, state: { ...state, done: true, winnerId } as never } : { status: "CANCELLED" }),
        },
      });
      if (flip.count === 0) return false;
      if (winnerId) await payoutWinner(tx, winnerId, m.betAmount);
      else await refundBet(tx, m.hostId, m.guestId, m.betAmount);
      return true;
    });
    if (!ended) continue;
    if (winnerId) keepAlive(checkAchievements(winnerId, { gameWon: true }));

    const players = [m.hostId, m.guestId];
    pushToUsers(players, "coins:changed", {});
    for (const id of players) {
      createNotification({
        userId: id,
        type: "game_ended",
        title: !winnerId ? "⌛ Тоглолт цуцлагдлаа" : winnerId === id ? "🏆 Чи хожлоо" : "⌛ Хугацаа дууслаа",
        body: !winnerId
          ? `24 цаг хэн ч эхлээгүй тул ${m.betAmount} coin чинь буцаж орлоо`
          : winnerId === id
            ? `Өрсөлдөгч чинь 24 цаг хариулсангүй. ${m.betAmount * 2} coin чинийх`
            : `24 цаг хариулаагүй тул өрсөлдөгч чинь хожлоо`,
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
