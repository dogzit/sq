import { prisma } from "@/lib/db";
import type { Tx } from "@/lib/economy";
import { refundBet } from "@/lib/games";
import { removeMember } from "@/lib/lobbies";
import { endPairOf } from "@/lib/pair";

// Most relations cascade in the database. These helpers clear the few that do not.

/** Album photos point at submissions without a cascade, so they go first. */
async function dropAlbumPhotos(tx: Tx, submission: { userId?: string; questId?: string; quest?: { lobbyId: string } }) {
  await tx.albumPhoto.deleteMany({ where: { submission } });
}

export async function deleteQuest(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await dropAlbumPhotos(tx, { questId: id });
    await tx.quest.delete({ where: { id } });
  });
}

export async function deleteLobby(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await dropAlbumPhotos(tx, { quest: { lobbyId: id } });
    await tx.lobby.delete({ where: { id } });
  });
}

/**
 * Delete a user. Their lobbies live on: another member takes over, and an empty lobby is closed
 * and handed to the admin. Opponents in unfinished matches get their bets back.
 */
export async function deleteUser(id: string, adminId: string): Promise<void> {
  await prisma.user.findUniqueOrThrow({ where: { id }, select: { id: true } });

  const owned = await prisma.lobby.findMany({
    where: { ownerId: id, members: { some: { userId: id } } },
    select: { id: true },
  });
  for (const lobby of owned) await removeMember(lobby.id, id, id);

  await prisma.$transaction(async (tx) => {
    const matches = await tx.gameMatch.findMany({
      where: { status: "ACTIVE", OR: [{ hostId: id }, { guestId: id }] },
    });
    for (const m of matches) {
      const flip = await tx.gameMatch.updateMany({
        where: { id: m.id, status: "ACTIVE" },
        data: { status: "CANCELLED", endedAt: new Date() },
      });
      if (flip.count > 0) await refundBet(tx, m.hostId, m.guestId, m.betAmount);
    }

    await endPairOf(id, tx);
    await tx.lobby.updateMany({ where: { ownerId: id }, data: { ownerId: adminId } });
    await tx.lobbyInvite.deleteMany({ where: { OR: [{ senderId: id }, { receiverId: id }] } });
    await dropAlbumPhotos(tx, { userId: id });
    await tx.user.delete({ where: { id } });
  });
}
