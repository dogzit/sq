import { FAMILY_NAME } from "@/lib/classroom-rules";
import { prisma } from "@/lib/db";
import { freshCode } from "@/lib/lobbies";
import { createNotification } from "@/lib/notifications";
import { fillDailyQuests } from "@/lib/quests";

// A family team is a parent and a child, and whoever else lives at home.
//
// - Its quests are written for two ages at once, see `family-quests.ts`.
// - Its photos stay at home: not in the feed of friends, not on profiles.
// - It is on no map. The app must not become a way to follow a child.
// - Being in it opens nothing of the child's other teams. A parent and a child can become friends
//   like everybody else, when both of them want that.
// - A vote stays open for a day, because the only other person may be at work.

/**
 * The family team of a child, for the parent who has agreed. The child leads it, because the parent has
 * no account yet and comes in by its code. Asked again, it is the same team.
 */
export async function openFamily(childId: string, relation: string | null): Promise<{ id: string; code: string }> {
  const code = await freshCode();
  const { isNew, ...team } = await prisma.$transaction(async (tx) => {
    // Two taps, or two parents at the same moment, must not make two teams
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${childId} FOR UPDATE`;
    const found = await tx.lobby.findFirst({
      where: { kind: "FAMILY", isActive: true, members: { some: { userId: childId } } },
      orderBy: { createdAt: "asc" },
      select: { id: true, code: true },
    });
    if (found) return { ...found, isNew: false };
    const made = await tx.lobby.create({
      data: { name: FAMILY_NAME, kind: "FAMILY", code, ownerId: childId, members: { create: { userId: childId, role: "OWNER" } } },
      select: { id: true, code: true },
    });
    return { ...made, isNew: true };
  });
  if (isNew) {
    await fillDailyQuests(team.id, { ai: false }).catch((e) => console.error("First quests of a family failed:", e));
    createNotification({
      userId: childId,
      type: "family_opened",
      title: "Гэр бүлийн баг нээгдлээ",
      body: `${relation ?? "Эцэг эх"} чинь чамтай хамт тоглохоор боллоо. Өнөөдрийн quest-ээ хамт сонгоорой.`,
      metadata: { lobbyId: team.id },
    }).catch(() => {});
  }
  return team;
}
