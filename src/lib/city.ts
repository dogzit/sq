import { CITY_STEPS, cityPrize, nextCityStep, type CityStep } from "@/lib/city-rules";
import { prisma } from "@/lib/db";
import { keepAlive } from "@/lib/keep-alive";
import { createNotification } from "@/lib/notifications";
import { givePrize } from "@/lib/prizes";
import { sendPushToUsers } from "@/lib/push";

/** Who lit each window, the oldest first: every approved quest of the direction KIND, of this season and of all before it. Never send this list to a client. */
async function lamplighters(): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ userId: string }[]>`
    SELECT "userId" FROM (
      SELECT s."userId", s."createdAt" AS "at", s."id"
      FROM "QuestSubmission" s JOIN "Quest" q ON q."id" = s."questId"
      WHERE s."vetoStatus" = 'APPROVED' AND q."pillar" = 'KIND'
      UNION ALL
      SELECT "userId", "doneAt", "id" FROM "PastQuest" WHERE "status" = 'APPROVED' AND "pillar" = 'KIND'
    ) deed
    ORDER BY "at", "id"`;
  return rows.map((r) => r.userId);
}

/** The city as this person sees it. Other people are only a number. */
export async function cityFor(userId: string) {
  const prizes = CITY_STEPS.flatMap((s) => s.prize?.value ?? []);
  const [lit, owned] = await Promise.all([
    lamplighters(),
    prisma.userShopItem.findMany({ where: { userId, item: { value: { in: prizes } } }, select: { id: true, item: { select: { value: true } } } }),
  ]);
  return {
    total: lit.length,
    people: new Set(lit).size,
    /** The numbers of their own windows, from 0 */
    mine: lit.flatMap((id, n) => (id === userId ? n : [])),
    /** Purchase id by value, for the prizes that are already theirs */
    owned: Object.fromEntries(owned.map((o) => [o.item.value, o.id])),
  };
}
export type CityView = Awaited<ReturnType<typeof cityFor>>;

/** Write that the step is reached, hand out its prize and tell everybody who lit a window, all of it once. */
async function celebrate(step: CityStep, windows: Map<string, number>): Promise<void> {
  const people = (await prisma.user.findMany({ where: { id: { in: [...windows.keys()] }, suspendedAt: null }, select: { id: true } })).map((u) => u.id);
  const { prize } = step;
  const winners = prize ? people.filter((id) => windows.get(id)! >= prize.need) : [];
  const next = nextCityStep(step.at);
  const title = next ? `💡 ${step.at} цонх аслаа!` : "🎆 Хот бүхэлдээ гэрэлтлээ!";
  const what = next ? `${step.mn} гэрэлтэж байна.` : "1,000 сайн үйлийг бид хамтдаа хийлээ.";
  const groups = [
    { ids: winners, body: `${what} ${prize && cityPrize(prize.value)} чинийх боллоо. Одоо зүүгээрэй!` },
    { ids: people.filter((id) => !winners.includes(id)), body: next ? `${what} Дараагийнх нь ${next.at.toLocaleString("en-US")} цонхонд.` : what },
  ].filter((g) => g.ids.length > 0);

  const written = await prisma.$transaction(async (tx) => {
    // Two good deeds can be approved in the same second
    const { count } = await tx.cityStep.createMany({ data: [{ at: step.at }], skipDuplicates: true });
    if (count === 0) return false;
    if (prize) await givePrize(tx, prize.value, winners);
    await tx.notification.createMany({ data: groups.flatMap(({ ids, body }) => ids.map((userId) => ({ userId, type: "city_step", title, body }))) });
    return true;
  });
  if (written) for (const { ids, body } of groups) await sendPushToUsers(ids, { title, body, type: "city_step", url: "/city" });
}

/** Called after a good deed of this person was approved. Whoever comes after a step was reached still gets its prize. */
export async function cityGrew(userId: string): Promise<void> {
  const lit = await lamplighters();
  const reached = CITY_STEPS.filter((s) => lit.length >= s.at);
  if (reached.length === 0) return;

  const windows = new Map<string, number>();
  for (const id of lit) windows.set(id, (windows.get(id) ?? 0) + 1);
  const told = new Set((await prisma.cityStep.findMany({ select: { at: true } })).map((s) => s.at));
  for (const step of reached) {
    if (!told.has(step.at)) {
      await celebrate(step, windows);
      continue;
    }
    const { prize } = step;
    if (!prize || (windows.get(userId) ?? 0) < prize.need) continue;
    const given = await prisma.$transaction((tx) => givePrize(tx, prize.value, [userId]));
    if (!given?.got.length) continue;
    keepAlive(
      createNotification({
        userId,
        type: "city_prize",
        title: `${given.item.iconEmoji} ${given.item.name} чинийх боллоо`,
        body: "Гэрэлт хотод цонх асаасанд баярлалаа. Одоо зүүгээрэй!",
      }),
    );
  }
}
