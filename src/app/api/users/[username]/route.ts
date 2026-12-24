import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { areConnected } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { isBlockedBy } from "@/lib/blocks";
import { FRIENDS_MAY_SEE } from "@/lib/classroom";
import { canReach } from "@/lib/contact";
import { VISIBLE } from "@/lib/legal";
import { ageFromBirthDate } from "@/lib/mongolia-time";
import { shownPartner } from "@/lib/pair";
import { isCamping } from "@/lib/safe-mode";
import { liveStreak } from "@/lib/streak";

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { username } = await params;

  const found = await prisma.user.findFirst({
    where: { username, ...(me.isAdmin ? {} : VISIBLE) },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
      xp: true,
      coins: true,
      level: true,
      streak: true,
      lastStreakDate: true,
      equippedTitle: true,
      createdAt: true,
      birthDate: true,
      isSafeMode: true,
      safeModeExpires: true,
      interests: true,
      isProfileComplete: true,
      equippedFrameValue: true,
      _count: {
        select: {
          submissions: { where: { vetoStatus: "APPROVED" } },
          achievements: true,
        },
      },
    },
  });
  if (!found || (!me.isAdmin && (await isBlockedBy(found.id, me.id)))) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
  const blocked = await isBlockedBy(me.id, found.id);

  // Anybody can sign up, and most players are minors. A stranger sees the name and the level only.
  // Friends and lobby mates also see photos, interests and the age, never the birth date itself.
  const close = me.id === found.id || me.isAdmin || (!blocked && (await areConnected(me.id, found.id)));
  const { birthDate, isSafeMode, safeModeExpires, lastStreakDate, ...profile } = found;
  const user = {
    ...profile,
    streak: liveStreak({ streak: profile.streak, lastStreakDate }),
    bio: close ? profile.bio : null,
    interests: close ? profile.interests : [],
    age: close ? ageFromBirthDate(birthDate) : null,
    isCamping: isCamping({ isSafeMode, safeModeExpires }),
  };
  const canAsk = close || (await canReach(me, found));
  if (!canAsk) user.avatarUrl = null;

  // Friendship state between me and target
  let friendship: {
    id: string;
    status: string;
    direction: "outgoing" | "incoming";
  } | null = null;
  if (me.id !== user.id) {
    const f = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: me.id, addresseeId: user.id },
          { requesterId: user.id, addresseeId: me.id },
        ],
      },
    });
    if (f) {
      friendship = {
        id: f.id,
        status: f.status,
        direction: f.requesterId === me.id ? "outgoing" : "incoming",
      };
    }
  }

  // Last 6 approved submissions for showcase
  const recentSubmissions = !close ? [] : await prisma.questSubmission.findMany({
    // Photos of personal quests and dates are shown to their owner only, and those of a class or a family stay in it
    where: { userId: user.id, vetoStatus: "APPROVED", ...(me.id !== user.id && { quest: { forUserId: null, pairId: null, ...FRIENDS_MAY_SEE } }) },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: {
      id: true,
      mediaUrl: true,
      mediaType: true,
      caption: true,
      createdAt: true,
      quest: { select: { title: true } },
    },
  });

  // Friend count
  const friendCount = await prisma.friendship.count({
    where: {
      status: "ACCEPTED",
      OR: [{ requesterId: user.id }, { addresseeId: user.id }],
    },
  });

  return NextResponse.json({
    user,
    partner: close ? await shownPartner(user.id) : null,
    isSelf: me.id === user.id,
    limited: !close,
    canAsk,
    blocked,
    friendship,
    friendCount,
    recentSubmissions,
  });
}
