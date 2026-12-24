import { rewardFor } from "@/lib/ai-quest";
import { createNotification } from "@/lib/notifications";
import { PairError, myPair, startDate } from "@/lib/pair";
import { ideaById } from "@/lib/pair-content";
import { pairRoute } from "@/lib/pair-route";

/** Turn an idea that both like into this week's date. */
export const POST = pairRoute(async (user, body) => {
  const idea = ideaById((body as { ideaId?: unknown } | null)?.ideaId);
  if (!idea) throw new PairError("Санаагаа сонгоно уу", 400);
  const { pair, otherId } = await myPair(user.id);
  const difficulty = idea.minutes <= 20 ? "EASY" : idea.minutes <= 45 ? "MEDIUM" : "HARD";
  const quest = await startDate(pair, idea.id, { difficulty, ...rewardFor(difficulty, idea.minutes) });
  createNotification({ userId: otherId, type: "pair_date", title: "📅 Болзоо товлогдлоо", body: `${user.displayName} сонгосон: ${idea.title}`, metadata: { questId: quest.id }, fromUserId: user.id }).catch(() => {});
  return { questId: quest.id };
});
