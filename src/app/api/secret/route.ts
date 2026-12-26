import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { SecretError, cancelGame, doDeed, drawGame, guess, joinGame, leaveGame, sayThanks, secretState, sendParcel, showGame, startGame } from "@/lib/secret";
import { userRoute } from "@/lib/user-route";

const id = z.string().min(1).max(40);
const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("start"), day: z.iso.date() }),
  z.strictObject({ action: z.enum(["join", "leave", "cancel", "draw", "show", "thanks"]) }),
  z.strictObject({ action: z.enum(["deed", "parcel", "guess"]), id }),
]);

const teamOf = (query: URLSearchParams) => {
  const team = query.get("team");
  if (!team) throw new SecretError("Багаа сонгоорой", 400);
  return team;
};

export const GET = userRoute((user, _, query) => secretState(user.id, teamOf(query)));

/** One step in the game of a team. The answer is how the game looks after it. */
export const POST = userRoute(async (user, body, query) => {
  const team = teamOf(query);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new SecretError("Буруу хүсэлт", 400);
  if (!(await rateLimit(`secret:${user.id}`, { maxRequests: 60, windowMs: 10 * 60 * 1000 })).success) throw new SecretError("Түр амраад дахин оролдоорой", 429);

  const step = parsed.data;
  switch (step.action) {
    case "start": await startGame(user, team, step.day); break;
    case "join": await joinGame(user.id, team); break;
    case "leave": await leaveGame(user.id, team); break;
    case "cancel": await cancelGame(user.id, team); break;
    case "draw": await drawGame(user.id, team); break;
    case "show": await showGame(user.id, team); break;
    case "thanks": await sayThanks(user, team); break;
    case "deed": await doDeed(user.id, team, step.id); break;
    case "parcel": await sendParcel(user.id, team, step.id); break;
    case "guess": await guess(user.id, team, step.id); break;
  }
  return secretState(user.id, team);
});
