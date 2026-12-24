import { prisma } from "@/lib/db";
import { isInPair } from "@/lib/pair";

export async function isLobbyMember(userId: string, lobbyId: string): Promise<boolean> {
  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId, lobbyId } },
    select: { id: true },
  });
  return !!member;
}

/** Global quests are open to everyone. Lobby quests need membership, personal quests need their owner and dates need one of the two (admins may look in). */
export async function canAccessQuest(
  user: { id: string; isAdmin: boolean },
  quest: { lobbyId: string | null; forUserId: string | null; pairId: string | null },
): Promise<boolean> {
  if (user.isAdmin) return true;
  if (quest.forUserId && quest.forUserId !== user.id) return false;
  if (quest.pairId) return isInPair(user.id, quest.pairId);
  if (!quest.lobbyId) return true;
  return isLobbyMember(user.id, quest.lobbyId);
}

/** True when two users are friends or share a team. Being in one class or family is not enough, see `classroom-rules.ts` and `family.ts`. */
export async function areConnected(aId: string, bId: string): Promise<boolean> {
  const [friendship, sharedLobby] = await Promise.all([
    prisma.friendship.findFirst({
      where: {
        status: "ACCEPTED",
        OR: [
          { requesterId: aId, addresseeId: bId },
          { requesterId: bId, addresseeId: aId },
        ],
      },
      select: { id: true },
    }),
    prisma.lobbyMember.findFirst({
      where: { userId: aId, lobby: { kind: "TEAM", members: { some: { userId: bId } } } },
      select: { id: true },
    }),
  ]);
  return !!friendship || !!sharedLobby;
}
