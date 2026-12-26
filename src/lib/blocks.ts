import { prisma } from "@/lib/db";
import { endPairBetween } from "@/lib/pair";
import { endSecretBetween } from "@/lib/secret";

/** True when `userId` has blocked `otherId`. */
export async function isBlockedBy(userId: string, otherId: string): Promise<boolean> {
  return !!(await prisma.block.findUnique({
    where: { blockerId_blockedId: { blockerId: userId, blockedId: otherId } },
    select: { blockerId: true },
  }));
}

/** True when either of the two has blocked the other. */
export async function isBlocked(aId: string, bId: string): Promise<boolean> {
  return (await prisma.block.count({
    where: { OR: [{ blockerId: aId, blockedId: bId }, { blockerId: bId, blockedId: aId }] },
  })) > 0;
}

/** People this user has blocked. Their words are hidden from this user. */
export async function blockedByMe(userId: string): Promise<string[]> {
  const rows = await prisma.block.findMany({ where: { blockerId: userId }, select: { blockedId: true } });
  return rows.map((r) => r.blockedId);
}

/** Everybody on either side of a block with this user. They cannot find or reach each other. */
export async function blockedEitherWay(userId: string): Promise<string[]> {
  const rows = await prisma.block.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
  return [...new Set(rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId)))];
}

/** Block someone and end what connects the two: being a pair or secret friends, the friendship, open invitations and open challenges. */
export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  const pair = (a: string, b: string) => ({ OR: [{ [a]: blockerId, [b]: blockedId }, { [a]: blockedId, [b]: blockerId }] });
  await prisma.$transaction(async (tx) => {
    await tx.block.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      update: {},
      create: { blockerId, blockedId },
    });
    await endPairBetween(tx, blockerId, blockedId);
    await endSecretBetween(tx, blockerId, blockedId);
    await tx.friendship.deleteMany({ where: pair("requesterId", "addresseeId") });
    await tx.lobbyInvite.deleteMany({ where: { status: "PENDING", ...pair("senderId", "receiverId") } });
    await tx.gameMatch.updateMany({ where: { status: "PENDING", ...pair("hostId", "guestId") }, data: { status: "CANCELLED", endedAt: new Date() } });
  });
}
