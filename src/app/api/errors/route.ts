import { z } from "zod";
import { tellAdmins } from "@/lib/alarm";
import { userRoute } from "@/lib/user-route";
import { rateLimit } from "@/lib/rate-limit";

const body = z.object({ place: z.string().max(80), reason: z.string().max(400) });
/** Codes and names in an address belong to people: /quests/cmx1… becomes /quests/… */
const withoutIds = (place: string) => place.split("?")[0].replace(/\/(?=[^/]*\d)[\w-]{6,}/g, "/…").replace(/^(\/(?:users|join|certificate))\/[^/]+/, "$1/…");

/** A page or an upload that broke on somebody's phone. Only the place and the reason are kept, not who it was. */
export const POST = userRoute(async (user, sent) => {
  const parsed = body.safeParse(sent);
  if (!parsed.success || !(await rateLimit(`errors:${user.id}`, { maxRequests: 5, windowMs: 60 * 60_000 })).success) return;
  await tellAdmins(`утас ${withoutIds(parsed.data.place)}`, parsed.data.reason);
});
