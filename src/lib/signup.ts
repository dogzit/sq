import { startSession } from "@/lib/auth";
import { askGuardian } from "@/lib/consent";
import { prisma } from "@/lib/db";
import { keepAlive } from "@/lib/keep-alive";
import { needsParent } from "@/lib/legal";
import { joinWaiting } from "@/lib/lobbies";

export interface NewPlayer {
  email: string;
  username: string;
  displayName: string;
  passwordHash: string;
  birthDate: Date | null;
  termsVersion: number | null;
  termsAcceptedAt: Date | null;
  joinCode: string | null;
  invitedById: string | null;
  googleId?: string;
  salyutId?: string;
}

/**
 * The first moment of a player whose email is proven, by our code, by Google or by Salyut: the row, the letter to the
 * parent, the session, and the team whose link brought them here.
 */
export async function createPlayer(player: NewPlayer, guardianEmail: string | null) {
  const user = await prisma.$transaction(async (tx) => {
    // Who sent the link may have left since then
    const inviter = player.invitedById && (await tx.user.findUnique({ where: { id: player.invitedById }, select: { id: true } }));
    const created = await tx.user.create({ data: { ...player, emailVerified: true, invitedById: inviter ? inviter.id : null } });
    await tx.pendingSignup.deleteMany({ where: { email: player.email } });
    return created;
  });

  const waits = needsParent(user.birthDate);
  if (waits && guardianEmail) keepAlive(askGuardian(user, guardianEmail));
  await startSession(user);
  // Under 18 the team waits for the parent's answer (see /api/consent)
  const team = waits ? null : await joinWaiting(user.id);
  return {
    lobbyId: team?.id ?? null,
    user: { id: user.id, email: user.email, username: user.username, displayName: user.displayName },
  };
}
