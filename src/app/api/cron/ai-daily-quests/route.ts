import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateQuests } from "@/lib/ai-quest";
import { getDayContext } from "@/lib/quest-context";
import { lobbyBrief, questFields } from "@/lib/quests";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { isCronRequest } from "@/lib/cron-auth";
import { mongoliaEndOfDay, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { resolveExpiredSubmissions } from "@/lib/submissions";

// Vercel Cron — өдөр бүр өглөө 07:00 UTC+8 (Mongolia)
// cron expression: "0 23 * * *"  → UTC 23:00 = UTC+8 07:00

const QUESTS_PER_LOBBY = 5;

export const maxDuration = 60;

export async function GET(req: Request) {
  if (!isCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return generateAndInsert(false);
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }
  // An admin who presses the button wants more quests, even when today's are there
  return generateAndInsert(true);
}

async function generateAndInsert(evenIfDone: boolean) {
  try {
    const startedAt = new Date();

    await prisma.quest.updateMany({
      where: {
        status: "ACTIVE",
        expiresAt: { lt: startedAt },
      },
      data: { status: "EXPIRED" },
    });
    await resolveExpiredSubmissions({}, 100);

    const lobbies = await prisma.lobby.findMany({
      where: {
        isActive: true,
        // Two deployments share this database and both run this job. The second one finds nothing left to do.
        ...(!evenIfDone && {
          quests: { none: { questType: "DAILY", isAiGenerated: true, createdAt: { gte: mongoliaStartOfDay(startedAt) } } },
        }),
      },
      select: { id: true },
    });

    if (lobbies.length === 0) {
      return NextResponse.json({
        success: true,
        lobbies: 0,
        generated: 0,
        inserted: 0,
        message: "Quest шаардлагатай баг алга",
      });
    }

    const endOfDay = mongoliaEndOfDay(startedAt);
    const ctx = await getDayContext(startedAt);

    const results = await Promise.all(
      lobbies.map(async (lobby) => {
        const quests = await generateQuests(QUESTS_PER_LOBBY, {
          ...(await lobbyBrief(lobby.id)),
          ctx,
        });
        if (quests.length === 0) return { lobbyId: lobby.id, inserted: 0 };

        const created = await prisma.$transaction(
          quests.map((q) =>
            prisma.quest.create({
              data: { ...questFields(q), questType: "DAILY", expiresAt: endOfDay, lobbyId: lobby.id },
              select: { id: true },
            }),
          ),
        );
        return { lobbyId: lobby.id, inserted: created.length };
      }),
    );

    const totalInserted = results.reduce((sum, r) => sum + r.inserted, 0);
    const elapsedMs = Date.now() - startedAt.getTime();

    return NextResponse.json({
      success: true,
      lobbies: lobbies.length,
      requestedPerLobby: QUESTS_PER_LOBBY,
      inserted: totalInserted,
      elapsedMs,
      perLobby: results,
    });
  } catch (err) {
    console.error("AI daily quests cron failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
