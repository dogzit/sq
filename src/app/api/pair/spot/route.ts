import { z } from "zod";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { PairError, SPOT_MS, myPair, roughSpot } from "@/lib/pair";
import { rateLimit } from "@/lib/rate-limit";
import { userRoute } from "@/lib/user-route";

const schema = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });
/** How often in two hours. The distances from many made-up places would tell where the other one is. */
const TRIES = 2;

/** Share a rough place for two hours. The other one never gets the place, only the distance, and only after sharing too. */
export const POST = userRoute(async (user, body) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new PairError("Байршил олдсонгүй", 400);
  const { pair, side, otherId } = await myPair(user.id);
  const { success, remaining } = await rateLimit(`pair-spot:${user.id}`, { maxRequests: TRIES, windowMs: SPOT_MS });
  if (!success) throw new PairError(`Зайг 2 цагт ${TRIES} удаа л хэмжинэ. Дараа дахин оролдоорой`, 429);
  await prisma.pair.update({ where: { id: pair.id }, data: { [`${side}Spot`]: roughSpot(parsed.data.latitude, parsed.data.longitude), [`${side}SpotAt`]: new Date() } });
  if (remaining === TRIES - 1) {
    createNotification({ userId: otherId, type: "pair_spot", title: "📍 Бид хэр хол байна?", body: `${user.displayName} та хоёрын зайг мэдмээр байна. Зөвшөөрөх эсэх нь чиний сонголт`, fromUserId: user.id }).catch(() => {});
  }
});

export const DELETE = userRoute(async (user) => {
  const { pair, side } = await myPair(user.id);
  await prisma.pair.update({ where: { id: pair.id }, data: { [`${side}Spot`]: null, [`${side}SpotAt`]: null } });
});
