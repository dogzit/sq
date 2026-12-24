import { prisma } from "@/lib/db";
import { INVITE_FRAME } from "@/lib/invite-rules";
import { createNotification } from "@/lib/notifications";
import { givePrize } from "@/lib/prizes";

/** The member of a team of friends who sent this link, or null */
export async function inviterOf(code: string | undefined, mark: string | undefined): Promise<string | null> {
  if (!code || !mark) return null;
  const member = await prisma.lobbyMember.findFirst({
    where: { userId: { endsWith: mark }, lobby: { code, kind: "TEAM", isActive: true } },
    select: { userId: true },
  });
  return member?.userId ?? null;
}

/**
 * Called after a team quest of this person was approved. The first one gives the frame to both,
 * and then the app forgets who brought whom.
 */
export async function inviteKept(userId: string): Promise<void> {
  const friend = await prisma.user.findUnique({ where: { id: userId }, select: { displayName: true, username: true, invitedById: true } });
  const inviterId = friend?.invitedById;
  if (!inviterId) return;

  const given = await prisma.$transaction(async (tx) => {
    // Two quests can be approved in the same second
    const { count } = await tx.user.updateMany({ where: { id: userId, invitedById: inviterId }, data: { invitedById: null } });
    if (count === 0) return null;
    const prize = await givePrize(tx, INVITE_FRAME, [userId, inviterId]);
    if (!prize) throw new Error(`The shop has no ${INVITE_FRAME}`);
    return prize;
  });
  if (!given) return;

  const { item, got } = given;
  await Promise.all([
    got.includes(userId) &&
      createNotification({
        userId,
        type: "invite_prize",
        title: `${item.iconEmoji} «${item.name}» чинийх боллоо`,
        body: "Багийн эхний quest чинь батлагдлаа. Чамайг урьсан найз чинь ч ижил хүрээтэй. Одоо зүүгээрэй!",
      }),
    createNotification({
      userId: inviterId,
      type: got.includes(inviterId) ? "invite_prize" : "invite_friend",
      title: `${item.iconEmoji} ${friend.displayName} эхний quest-ээ хийлээ`,
      body: got.includes(inviterId) ? `Чиний урьсан найз. «${item.name}» хүрээ хоёуланд чинь орлоо. Одоо зүүгээрэй!` : `Чиний урьсан найз. Одоо чинийхтэй ижил «${item.name}» хүрээтэй боллоо.`,
      metadata: { username: friend.username },
      fromUserId: userId,
    }),
  ]);
}
