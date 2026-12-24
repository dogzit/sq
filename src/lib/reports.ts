import { areConnected, canAccessQuest, isLobbyMember } from "@/lib/access";
import { prisma } from "@/lib/db";
import { wordsToPartner } from "@/lib/pair";

type Kind = "USER" | "MESSAGE" | "COMMENT" | "SUBMISSION";
interface Subject {
  targetId: string;
  /** What it said or showed when it was reported */
  snapshot: string | null;
}

/** Find what is reported. Null when it does not exist or this person cannot see it. */
export async function findSubject(me: { id: string; isAdmin: boolean }, kind: Kind, id: string): Promise<Subject | null> {
  if (kind === "USER") {
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, displayName: true, username: true, bio: true, avatarUrl: true } });
    if (!user) return null;
    // What a partner writes is seen by one person only, so the admin gets it with the report
    const words = await wordsToPartner(user.id, me.id);
    return { targetId: user.id, snapshot: [`${user.displayName} (@${user.username})`, user.bio, user.avatarUrl, ...words].filter(Boolean).join("\n") };
  }
  if (kind === "MESSAGE") {
    const m = await prisma.lobbyMessage.findUnique({ where: { id }, select: { userId: true, body: true, lobbyId: true } });
    return m && (await isLobbyMember(me.id, m.lobbyId)) ? { targetId: m.userId, snapshot: m.body } : null;
  }
  if (kind === "COMMENT") {
    const c = await prisma.submissionComment.findUnique({
      where: { id },
      select: { userId: true, body: true, submission: { select: { quest: { select: { lobbyId: true, forUserId: true, pairId: true } } } } },
    });
    return c && (await canAccessQuest(me, c.submission.quest)) ? { targetId: c.userId, snapshot: c.body } : null;
  }
  const s = await prisma.questSubmission.findUnique({
    where: { id },
    select: { userId: true, mediaUrl: true, caption: true, quest: { select: { lobbyId: true, forUserId: true, pairId: true } } },
  });
  // Friends see each other's photos in the weekly feed, also from groups they are not in
  const visible = s && ((await canAccessQuest(me, s.quest)) || (!s.quest.forUserId && !s.quest.pairId && (await areConnected(me.id, s.userId))));
  return visible ? { targetId: s.userId, snapshot: [s.caption, s.mediaUrl].filter(Boolean).join("\n") } : null;
}
