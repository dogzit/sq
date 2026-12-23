import { prisma } from "@/lib/db";
import { checkAchievements } from "@/lib/achievements";
import type { Tx } from "@/lib/economy";
import { keepAlive } from "@/lib/keep-alive";

/** Lock a lobby until the transaction ends, so member changes happen one at a time. */
async function lockLobby(tx: Tx, lobbyId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Lobby" WHERE "id" = ${lobbyId} FOR UPDATE`;
  return tx.lobby.findUnique({
    where: { id: lobbyId },
    include: { members: { orderBy: { joinedAt: "asc" } } },
  });
}

export type JoinResult = "joined" | "already-member" | "full" | "not-found";

/** Add a member without ever going over `maxMembers`. Pending invites to this lobby are closed. */
export async function joinLobby(userId: string, lobbyId: string): Promise<JoinResult> {
  const result = await prisma.$transaction(async (tx): Promise<JoinResult> => {
    const lobby = await lockLobby(tx, lobbyId);
    if (!lobby || !lobby.isActive) return "not-found";

    const member = lobby.members.some((m) => m.userId === userId);
    if (!member && lobby.members.length >= lobby.maxMembers) return "full";

    if (!member) await tx.lobbyMember.create({ data: { userId, lobbyId } });
    await tx.lobbyInvite.updateMany({
      where: { receiverId: userId, lobbyId, status: "PENDING" },
      data: { status: "ACCEPTED" },
    });
    return member ? "already-member" : "joined";
  });
  if (result === "joined") keepAlive(checkAchievements(userId, { lobbiesJoined: 1 }));
  return result;
}

export type RemoveResult =
  | { status: "removed"; newOwnerId: string | null; closed: boolean }
  | { status: "not-found" }
  | { status: "forbidden" };

/**
 * Leave a lobby (actor = target) or kick someone. Owners can kick anyone, admins only members.
 * When the owner leaves, the longest-serving admin (or else member) takes over. When the last
 * member leaves, the lobby is closed; its quests and photos stay in the database.
 */
export async function removeMember(
  lobbyId: string,
  actorId: string,
  targetId: string,
): Promise<RemoveResult> {
  return prisma.$transaction(async (tx): Promise<RemoveResult> => {
    const lobby = await lockLobby(tx, lobbyId);
    const actor = lobby?.members.find((m) => m.userId === actorId);
    const target = lobby?.members.find((m) => m.userId === targetId);
    if (!lobby || !actor || !target) return { status: "not-found" };

    if (actorId !== targetId) {
      const allowed =
        target.role !== "OWNER" &&
        (actor.role === "OWNER" || (actor.role === "ADMIN" && target.role === "MEMBER"));
      if (!allowed) return { status: "forbidden" };
    }

    await tx.lobbyMember.delete({ where: { id: target.id } });

    const rest = lobby.members.filter((m) => m.id !== target.id);
    if (rest.length === 0) {
      await tx.lobby.update({ where: { id: lobbyId }, data: { isActive: false } });
      return { status: "removed", newOwnerId: null, closed: true };
    }
    if (target.role !== "OWNER") return { status: "removed", newOwnerId: null, closed: false };

    const heir = rest.find((m) => m.role === "ADMIN") ?? rest[0];
    await tx.lobbyMember.update({ where: { id: heir.id }, data: { role: "OWNER" } });
    await tx.lobby.update({ where: { id: lobbyId }, data: { ownerId: heir.userId } });
    return { status: "removed", newOwnerId: heir.userId, closed: false };
  });
}
