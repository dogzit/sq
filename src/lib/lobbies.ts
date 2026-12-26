import { prisma } from "@/lib/db";
import { checkAchievements } from "@/lib/achievements";
import { OLDEST_BY_CODE } from "@/lib/classroom-rules";
import type { Tx } from "@/lib/economy";
import { keepAlive } from "@/lib/keep-alive";
import { isMinor } from "@/lib/legal";
import { ageFromBirthDate } from "@/lib/mongolia-time";
import { createNotification } from "@/lib/notifications";
import { stepOut } from "@/lib/secret";
import { generateLobbyCode } from "@/lib/utils";

/** Lock a lobby until the transaction ends, so member changes happen one at a time. */
async function lockLobby(tx: Tx, lobbyId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Lobby" WHERE "id" = ${lobbyId} FOR UPDATE`;
  return tx.lobby.findUnique({
    where: { id: lobbyId },
    include: { members: { orderBy: { joinedAt: "asc" }, include: { user: { select: { birthDate: true } } } } },
  });
}

export type JoinResult = "joined" | "already-member" | "full" | "not-found" | "removed" | "adult";

/** What to tell somebody who could not join */
export const JOIN_ERRORS: Record<Exclude<JoinResult, "joined" | "already-member">, { error: string; status: number }> = {
  "not-found": { error: "Ийм кодтой баг олдсонгүй", status: 404 },
  full: { error: "Энэ баг дүүрсэн байна", status: 400 },
  removed: { error: "Чамайг энэ багаас хассан байна. Ахлагчаас нь дахин урихыг хүсээрэй", status: 403 },
  adult: { error: "Энэ бол сургуулийн анги. Том хүн багшийнх нь урилгаар л орно", status: 403 },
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
    if (!member && !invited && lobby.kind === "CLASSROOM") {
      const { birthDate } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { birthDate: true } });
      if ((ageFromBirthDate(birthDate) ?? 0) > OLDEST_BY_CODE) return "adult";
    }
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
    select: { id: true, name: true, maxMembers: true, kind: true, school: true, approvedAt: true, _count: { select: { members: true } } },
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

/**
 * The owner names another leader, or takes that back. A classroom is led by grown-ups only, because its
 * leaders can take down what the students post.
 */
export async function setLeader(lobbyId: string, actorId: string, targetId: string, leads: boolean): Promise<"done" | "not-found" | "forbidden" | "minor"> {
  return prisma.$transaction(async (tx) => {
    const lobby = await lockLobby(tx, lobbyId);
    const actor = lobby?.members.find((m) => m.userId === actorId);
    const target = lobby?.members.find((m) => m.userId === targetId);
    if (!lobby || !actor || !target) return "not-found";
    if (actor.role !== "OWNER" || target.role === "OWNER") return "forbidden";
    if (leads && lobby.kind === "CLASSROOM" && isMinor(target.user.birthDate)) return "minor";
    await tx.lobbyMember.update({ where: { id: target.id }, data: { role: leads ? "ADMIN" : "MEMBER" } });
    return "done";
  });
}

export type RemoveResult =
  /** `sentHome` are the students of a class that closed, because its last teacher left */
  | { status: "removed"; newOwnerId: string | null; closed: boolean; name: string; classroom: boolean; sentHome: string[] }
  | { status: "not-found" }
  | { status: "forbidden" };

/**
 * Leave a lobby (actor = target) or kick someone. Owners can kick anyone, admins only members.
 * When the owner leaves, the longest-serving admin (or else member) takes over. When the last
 * member leaves, the lobby is closed; its quests and photos stay in the database. A class closes
 * with its last teacher, because nobody else in it is grown up enough to answer for it.
 */
export async function removeMember(
  lobbyId: string,
  actorId: string,
  targetId: string,
): Promise<RemoveResult> {
  const result = await prisma.$transaction(async (tx): Promise<RemoveResult> => {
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
    await stepOut(tx, targetId, lobbyId);
    if (actorId !== targetId) {
      const removal = { lobbyId, userId: targetId };
      await tx.lobbyRemoval.upsert({ where: { lobbyId_userId: removal }, update: { createdAt: new Date() }, create: removal });
      await tx.lobbyInvite.updateMany({ where: { lobbyId, receiverId: targetId, status: "PENDING" }, data: { status: "EXPIRED" } });
    }

    const rest = lobby.members.filter((m) => m.id !== target.id);
    const done = { status: "removed" as const, newOwnerId: null, closed: false, name: lobby.name, classroom: lobby.kind === "CLASSROOM", sentHome: [] as string[] };
    if (target.role !== "OWNER") return done;

    const heir = rest.find((m) => m.role === "ADMIN") ?? (lobby.kind === "CLASSROOM" ? undefined : rest[0]);
    if (!heir) {
      await tx.lobbyMember.deleteMany({ where: { lobbyId } });
      await tx.secretGame.deleteMany({ where: { lobbyId } });
      await tx.lobby.update({ where: { id: lobbyId }, data: { isActive: false, checkNote: null } });
      return { ...done, closed: true, sentHome: rest.map((m) => m.userId) };
    }
    await tx.lobbyMember.update({ where: { id: heir.id }, data: { role: "OWNER" } });
    await tx.lobby.update({ where: { id: lobbyId }, data: { ownerId: heir.userId } });
    return { ...done, newOwnerId: heir.userId };
  });
  if (result.status === "removed") {
    for (const userId of result.sentHome) {
      createNotification({ userId, type: "lobby_kicked", title: "Анги хаагдлаа", body: `«${result.name}» ангийн багш гарсан. Зураг, XP чинь үлдсэн` }).catch(() => {});
    }
  }
  return result;
}
