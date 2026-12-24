import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { FRIENDS_MAY_SEE } from "@/lib/classroom";

const PAGE_SIZE = 10;
// Pull a wider window from each source so interleaving doesn't drop events.
const FETCH_BUFFER = 25;
// The feed ends on purpose: a week of friends, then nothing more to scroll.
const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const cursor = searchParams.get("cursor");
  const cursorDate = cursor ? new Date(cursor) : null;
  if (cursor && (!cursorDate || Number.isNaN(cursorDate.getTime()))) {
    return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });
  }

  const fs = await prisma.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ requesterId: user.id }, { addresseeId: user.id }],
    },
    select: { requesterId: true, addresseeId: true },
  });
  const friendIds = fs.map((f) =>
    f.requesterId === user.id ? f.addresseeId : f.requesterId
  );

  if (friendIds.length === 0) {
    return NextResponse.json({ events: [], nextCursor: null });
  }

  const range = { gte: new Date(Date.now() - WINDOW_MS), ...(cursorDate ? { lt: cursorDate } : {}) };
  const [subs, achs, memberships] = await Promise.all([
    prisma.questSubmission.findMany({
      where: {
        userId: { in: friendIds },
        vetoStatus: "APPROVED",
        // A personal quest can come from a low mood, so its photo stays with its owner. A date belongs to two.
        quest: { forUserId: null, pairId: null, ...FRIENDS_MAY_SEE },
        createdAt: range,
      },
      orderBy: { createdAt: "desc" },
      take: FETCH_BUFFER,
      select: {
        id: true,
        createdAt: true,
        mediaUrl: true,
        mediaType: true,
        xpAwarded: true,
        caption: true,
        user: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true },
        },
        quest: { select: { id: true, title: true, pillar: true, lobbyId: true } },
      },
    }),
    prisma.userAchievement.findMany({
      where: {
        userId: { in: friendIds },
        claimed: true,
        unlockedAt: range,
      },
      orderBy: { unlockedAt: "desc" },
      take: FETCH_BUFFER,
      select: {
        id: true,
        unlockedAt: true,
        user: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true },
        },
        achievement: { select: { name: true, iconEmoji: true, rarity: true } },
      },
    }),
    prisma.lobbyMember.findMany({ where: { userId: user.id }, select: { lobbyId: true } }),
  ]);
  const myLobbies = new Set(memberships.map((m) => m.lobbyId));

  type FeedEvent =
    | {
        kind: "submission";
        id: string;
        at: string;
        user: typeof subs[number]["user"];
        quest: { id: string; title: string; pillar: string | null; open: boolean } | null;
        mediaUrl: string;
        mediaType: string;
        xpAwarded: number;
        caption: string | null;
      }
    | {
        kind: "achievement";
        id: string;
        at: string;
        user: typeof achs[number]["user"];
        achievement: { name: string; iconEmoji: string; rarity: string };
      };

  const merged: FeedEvent[] = [
    ...subs.map((s) => ({
      kind: "submission" as const,
      id: `sub_${s.id}`,
      at: s.createdAt.toISOString(),
      user: s.user,
      quest: s.quest && {
        id: s.quest.id,
        title: s.quest.title,
        pillar: s.quest.pillar,
        // Quests of other groups have no page this viewer may open
        open: !s.quest.lobbyId || myLobbies.has(s.quest.lobbyId),
      },
      mediaUrl: s.mediaUrl,
      mediaType: s.mediaType,
      xpAwarded: s.xpAwarded,
      caption: s.caption,
    })),
    ...achs.map((a) => ({
      kind: "achievement" as const,
      id: `ach_${a.id}`,
      at: a.unlockedAt.toISOString(),
      user: a.user,
      achievement: a.achievement,
    })),
  ];

  merged.sort((a, b) => (a.at < b.at ? 1 : -1));
  const page = merged.slice(0, PAGE_SIZE);

  // Has-more if we filled the page AND there is at least one more item in the
  // merged buffer beyond the page. nextCursor is the oldest "at" we returned.
  const nextCursor =
    page.length === PAGE_SIZE && merged.length > PAGE_SIZE
      ? page[page.length - 1].at
      : null;

  return NextResponse.json({ events: page, nextCursor });
}
