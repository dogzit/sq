import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { PairError, myPair, swipe } from "@/lib/pair";
import { ideaById } from "@/lib/pair-content";
import { userRoute } from "@/lib/user-route";

/** Like a date idea or pass on it. */
export const POST = userRoute(async (user, body) => {
  const { ideaId, liked } = (body ?? {}) as { ideaId?: unknown; liked?: unknown };
  const idea = ideaById(ideaId);
  if (!idea || typeof liked !== "boolean") throw new PairError("Буруу хүсэлт", 400);
  const { pair, otherId } = await myPair(user.id);
  const match = await swipe(pair, user.id, idea.id, liked);
  if (match) createNotification({ userId: otherId, type: "pair_match", title: "💞 Санаа нийллээ!", body: `Хоёуланд чинь таалагдсан: ${idea.title}`, fromUserId: user.id }).catch(() => {});
  return { match };
});

/** Bring the cards back that this person passed on. */
export const DELETE = userRoute(async (user) => {
  const { pair } = await myPair(user.id);
  await prisma.pairSwipe.deleteMany({ where: { pairId: pair.id, userId: user.id, liked: false } });
});
