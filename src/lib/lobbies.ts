import { prisma } from "@/lib/db";
import { checkAchievements } from "@/lib/achievements";
import type { Tx } from "@/lib/economy";
import { keepAlive } from "@/lib/keep-alive";
import { generateLobbyCode } from "@/lib/utils";

/** Lock a lobby until the transaction ends, so member changes happen one at a time. */
async function lockLobby(tx: Tx, lobbyId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Lobby" WHERE "id" = ${lobbyId} FOR UPDATE`;
  return tx.lobby.findUnique({
    where: { id: lobbyId },
    include: { members: { orderBy: { joinedAt: "asc" } } },
  });
}

export type JoinResult = "joined" | "already-member" | "full" | "not-found" | "removed";

/** What to tell somebody who could not join */
export const JOIN_ERRORS: Record<Exclude<JoinResult, "joined" | "already-member">, { error: string; status: number }> = {
  "not-found": { error: "Ийм кодтой баг олдсонгүй", status: 404 },
  full: { error: "Энэ баг дүүрсэн байна", status: 400 },
  removed: { error: "Чамайг энэ багаас хассан байна. Ахлагчаас нь дахин урихыг хүсээрэй", status: 403 },
};

/**
 * Add a member without ever going over `maxMembers`. Pending invites to this lobby are closed.
 * Somebody who was removed comes back by an invitation only, not by the code they still remember.
 */
export async function joinLobby(userId: string, lobbyId: string, { invited = false } = {}): Promise<JoinResult> {
  const result = await prisma.$transaction(async (tx): Promise<JoinResult> => {
    const lobby = await lockLobby(tx, lobbyId);
    if (!lobby || !lobby.isActive) return "not-found";

    const member = lobby.members.some((m) => m.userId === userId);
    const removal = { lobbyId, userId };
    if (!member && !invited && (await tx.lobbyRemoval.count({ where: removal }))) return "removed";
    if (!member && lobby.members.length >= lobby.maxMembers) return "full";

    if (!member) await tx.lobbyMember.create({ data: { userId, lobbyId } });
    if (invited) await tx.lobbyRemoval.deleteMany({ where: removal });
    await tx.lobbyInvite.updateMany({
      where: { receiverId: userId, lobbyId, status: "PENDING" },
      data: { status: "ACCEPTED" },
    });
    return member ? "already-member" : "joined";
  });
  if (result === "joined") keepAlive(checkAchievements(userId, { lobbiesJoined: 1 }));
  return result;
}

/** A team code that nobody has yet */
export async function freshCode(): Promise<string> {
  for (;;) {
    const code = generateLobbyCode();
    if (!(await prisma.lobby.count({ where: { code } }))) return code;
  }
}

/** Team that a code belongs to. People type it in small letters too. */
export function lobbyByCode(code: string) {
  return prisma.lobby.findFirst({
    where: { code: code.trim().toUpperCase(), isActive: true },
    select: { id: true, name: true, maxMembers: true, _count: { select: { members: true } } },
  });
}

/** Join the team whose link brought this person here, as soon as they may play. Returns that team, or null. */
export async function joinWaiting(userId: string): Promise<{ id: string; name: string } | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { joinCode: true } });
  if (!user?.joinCode) return null;
  await prisma.user.update({ where: { id: userId }, data: { joinCode: null } });
  const lobby = await lobbyByCode(user.joinCode);
  const result = lobby && (await joinLobby(userId, lobby.id));
  return lobby && (result === "joined" || result === "already-member") ? { id: lobby.id, name: lobby.name } : null;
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
    if (actorId !== targetId) {
      const removal = { lobbyId, userId: targetId };
      await tx.lobbyRemoval.upsert({ where: { lobbyId_userId: removal }, update: { createdAt: new Date() }, create: removal });
      await tx.lobbyInvite.updateMany({ where: { lobbyId, receiverId: targetId, status: "PENDING" }, data: { status: "EXPIRED" } });
    }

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
