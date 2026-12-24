import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLobbyMember } from "@/lib/access";
import { blockedByMe } from "@/lib/blocks";
import { activePair } from "@/lib/pair";
import { PUBLIC, fillPublicQuests } from "@/lib/quests";
import { resolveExpiredSubmissions } from "@/lib/submissions";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const lobbyId = searchParams.get("lobbyId");
  const now = new Date();

  if (lobbyId && !user.isAdmin && !(await isLobbyMember(user.id, lobbyId))) {
    return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  }

  // Votes that ran out are settled here, so nobody waits for the morning job
  const mine = lobbyId ? [lobbyId] : (await prisma.lobbyMember.findMany({ where: { userId: user.id }, select: { lobbyId: true } })).map((m) => m.lobbyId);
  await resolveExpiredSubmissions({ lobbyIds: mine });
  const pair = lobbyId ? null : await activePair(user.id);
  if (pair) await resolveExpiredSubmissions({ pairId: pair.id });
  const hidden = await blockedByMe(user.id);

  // The first visitor of the day brings the public quests, even when the morning job did not run
  if (!lobbyId && !(await prisma.quest.count({ where: { ...PUBLIC, status: "ACTIVE", expiresAt: { gt: now } } }))) {
    await fillPublicQuests().catch((e) => console.error("Public quests failed:", e instanceof Error ? e.message : e));
  }

  const quests = await prisma.quest.findMany({
    where: {
      AND: [
        lobbyId
          ? { lobbyId }
          : {
              OR: [
                { lobby: { members: { some: { userId: user.id } } } },
                PUBLIC,
                { forUserId: user.id },
                ...(pair ? [{ pairId: pair.id }] : []),
              ],
            },
        {
          OR: [
            { status: "ACTIVE", expiresAt: { gt: now } },
            // Closed quests stay listed while a submission still waits for votes.
            { submissions: { some: { vetoStatus: "PENDING", vetoDeadline: { gt: now } } } },
          ],
        },
      ],
    },
    include: {
      lobby: {
        select: {
          id: true,
          name: true,
          _count: { select: { members: true } },
        },
      },
      submissions: {
        where: { userId: user.id },
        select: {
          id: true,
          vetoStatus: true,
          mediaUrl: true,
          mediaType: true,
          approveCount: true,
          rejectCount: true,
        },
      },
      _count: {
        select: {
          submissions: {
            where: {
              userId: { notIn: [user.id, ...hidden] },
              vetoStatus: "PENDING",
              vetoDeadline: { gt: now },
              votes: { none: { voterId: user.id } },
            },
          },
        },
      },
    },
    orderBy: { expiresAt: "asc" },
  });

  return NextResponse.json({ quests });
}
