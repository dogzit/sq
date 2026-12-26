import { z } from "zod";
import { prisma } from "@/lib/db";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { PairError, acceptPair, activePair, askPair, closeAsk, endPairOf, myPair, pairState, singleState } from "@/lib/pair";
import { PETS } from "@/lib/pair-content";
import { getDayContext } from "@/lib/quest-context";
import { rateLimit } from "@/lib/rate-limit";
import { resolveExpiredSubmissions } from "@/lib/submissions";
import { userRoute } from "@/lib/user-route";

export const GET = userRoute(async (user) => {
  const pair = await activePair(user.id);
  if (!pair) return { pair: null, single: await singleState(user.id) };
  const both = await prisma.user.findMany({ where: { id: { in: [pair.askerId, pair.partnerId] } }, select: { town: true } });
  const [{ date, harsh, away, apart }] = await Promise.all([getDayContext(both.map((u) => u.town)), resolveExpiredSubmissions({ pairId: pair.id })]);
  return { pair: await pairState(pair, user.id, { month: Number(date.slice(5, 7)), day: date.slice(5), harsh, capital: !away && !apart }), single: null };
});

/** Ask a friend to become a pair. */
export const POST = userRoute(async (user, body) => {
  const friendId = (body as { userId?: unknown } | null)?.userId;
  if (typeof friendId !== "string") throw new PairError("Найзаа сонгоно уу", 400);
  if (!(await rateLimit(`pair-ask:${user.id}`, { maxRequests: 5, windowMs: 24 * 60 * 60 * 1000 })).success) {
    throw new PairError("Өнөөдөр хангалттай асуусан байна. Маргааш дахин оролдоорой", 429);
  }
  return { result: await askPair(user, friendId) };
});

const settings = z
  .object({
    metOn: z.iso.date("Огноо буруу байна").nullable(),
    petKind: z.enum(PETS.map((p) => p.id)),
    petName: z.string().trim().max(16, "Нэр 16 тэмдэгтээс ихгүй"),
    shows: z.boolean(),
  })
  .partial();

/** Answer a question, or change something about the pair. */
export const PATCH = userRoute(async (user, body) => {
  const { action, id } = (body ?? {}) as { action?: unknown; id?: unknown };
  if (action === "accept" || action === "close") {
    if (typeof id !== "string") throw new PairError("Асуулт олдсонгүй", 404);
    return action === "accept" ? acceptPair(user, id) : closeAsk(user.id, id);
  }

  const parsed = settings.safeParse(body);
  if (!parsed.success) throw new PairError(parsed.error.issues[0]?.message ?? "Буруу хүсэлт", 400);
  const { metOn, petKind, petName, shows } = parsed.data;
  if (metOn && (metOn > mongoliaDateKey() || metOn < "2000-01-01")) throw new PairError("Ирээдүйн биш, жинхэнэ огноогоо сонгоорой", 400);
  const { pair, side } = await myPair(user.id);
  await prisma.pair.update({
    where: { id: pair.id },
    data: {
      petKind,
      ...(metOn !== undefined && { metOn: metOn && new Date(`${metOn}T00:00:00Z`) }),
      ...(petName !== undefined && { petName: petName || null }),
      ...(shows !== undefined && { [`${side}Shows`]: shows }),
    },
  });
});

/** End it. One of the two is enough, and the other gets no message. */
export const DELETE = userRoute((user) => endPairOf(user.id));
