import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureEventQuests, eventProgress, grantEventRewards } from "@/lib/event-quests";
import { liveEvent, shownEvent } from "@/lib/events";

/** The event of these days as this player sees it: their five quests, what they have won and what everybody did together. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const event = shownEvent();
  if (!event) return NextResponse.json({ event: null });

  const teams = await prisma.lobbyMember.findMany({ where: { userId: user.id }, orderBy: { joinedAt: "desc" }, select: { lobbyId: true } });
  const lobbyIds = teams.map((t) => t.lobbyId);
  if (liveEvent()?.id === event.id) await ensureEventQuests(event, lobbyIds);

  const progress = await eventProgress(user.id, event, lobbyIds);
  // The reward comes with the last approval. This catches the one that failed there.
  if (progress.done > 0) await grantEventRewards(user.id, event);

  const [owned, total] = await Promise.all([
    prisma.userShopItem.findMany({
      where: { userId: user.id, item: { value: { in: event.rewards.map((r) => r.value) } } },
      select: { id: true, item: { select: { value: true } } },
    }),
    prisma.questSubmission.count({ where: { vetoStatus: "APPROVED", quest: { eventId: event.id } } }),
  ]);

  return NextResponse.json({
    event: event.id,
    ...progress,
    /** Purchase id of every reward that is already theirs, to put it on */
    owned: Object.fromEntries(owned.map((o) => [o.item.value, o.id])),
    total,
  });
}
