import { areConnected } from "@/lib/access";
import { prisma } from "@/lib/db";
import { ADULT_AGE } from "@/lib/legal";
import { mongoliaDateKey } from "@/lib/mongolia-time";

// Most players are minors. An adult and a minor stay out of each other's sight, unless they already
// know each other in the app or are close in age, like two classmates of 17 and 18.

/** How far apart in years an adult and a minor may be and still find each other. */
const YEARS_ACROSS = 2;

function addYears(date: Date, years: number): Date {
  const moved = new Date(date);
  moved.setUTCFullYear(moved.getUTCFullYear() + years);
  return moved;
}

/** Birth dates of the people that somebody may find, ask or invite. Someone without a birth date fits nobody. */
export function reachOf(birthDate: Date | null, now = new Date()): { gte: Date } | { lte: Date } | null {
  if (!birthDate) return null;
  const lastAdult = addYears(new Date(`${mongoliaDateKey(now)}T00:00:00Z`), -ADULT_AGE);
  if (birthDate <= lastAdult) {
    const near = addYears(birthDate, YEARS_ACROSS);
    return { lte: near > lastAdult ? near : lastAdult };
  }
  const near = addYears(birthDate, -YEARS_ACROSS);
  const firstMinor = new Date(lastAdult.getTime() + 86_400_000);
  return { gte: near < firstMinor ? near : firstMinor };
}

export function mayMeet(mine: Date | null, theirs: Date | null, now = new Date()): boolean {
  const reach = reachOf(mine, now);
  if (!reach || !theirs) return false;
  return "lte" in reach ? theirs <= reach.lte : theirs >= reach.gte;
}

type Person = { id: string; birthDate: Date | null };

/** May this person send a friend request or an invitation to the other one? */
export async function canReach(me: Person & { isAdmin: boolean }, other: Person): Promise<boolean> {
  return me.isAdmin || mayMeet(me.birthDate, other.birthDate) || areConnected(me.id, other.id);
}

/** Ids of friends and team mates. Being in one class is not enough, see `classroom-rules.ts`. */
export async function circleOf(userId: string): Promise<string[]> {
  const [friends, mates] = await Promise.all([
    prisma.friendship.findMany({
      where: { status: "ACCEPTED", OR: [{ requesterId: userId }, { addresseeId: userId }] },
      select: { requesterId: true, addresseeId: true },
    }),
    prisma.lobbyMember.findMany({
      where: { userId: { not: userId }, lobby: { kind: "TEAM", members: { some: { userId } } } },
      select: { userId: true },
    }),
  ]);
  return [...new Set([...friends.map((f) => (f.requesterId === userId ? f.addresseeId : f.requesterId)), ...mates.map((m) => m.userId)])];
}
