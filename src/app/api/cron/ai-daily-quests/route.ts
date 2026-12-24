import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateQuests } from "@/lib/ai-quest";
import { getDayContext } from "@/lib/quest-context";
import { lobbyBrief, questFields } from "@/lib/quests";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { isCronRequest } from "@/lib/cron-auth";
import { mongoliaEndOfDay, mongoliaStartOfDay } from "@/lib/mongolia-time";
import { rateLimit } from "@/lib/rate-limit";
import { resolveExpiredSubmissions } from "@/lib/submissions";

// Vercel Cron — өдөр бүр өглөө 07:00 UTC+8 (Mongolia)
// cron expression: "0 23 * * *"  → UTC 23:00 = UTC+8 07:00

const QUESTS_PER_LOBBY = 5;

export const maxDuration = 300;
/** Lobbies written at the same time. More would hit the limits of the AI services and the database. */
const WORKERS = 8;
/** One AI answer can take 55 s, so after this moment the hand-written pool serves everybody who is left. */
const AI_UNTIL_MS = 200_000;
/** Nobody opened the app for this long: pool quests, no AI bill. */
const DORMANT_MS = 14 * 24 * 60 * 60 * 1000;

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

    const found = await prisma.lobby.findMany({
      where: {
        isActive: true,
        // Two deployments share this database and both run this job. The second one finds nothing left to do.
        ...(!evenIfDone && {
          quests: { none: { questType: "DAILY", isAiGenerated: true, createdAt: { gte: mongoliaStartOfDay(startedAt) } } },
        }),
      },
      select: { id: true, members: { select: { user: { select: { lastActiveAt: true } } } } },
    });
    // The groups that play the most come first, so a long list never costs them their AI quests
    const lobbies = found
      .map((l) => ({ id: l.id, seen: Math.max(0, ...l.members.map((m) => m.user.lastActiveAt.getTime())) }))
      .sort((a, b) => b.seen - a.seen);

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

    const done = { inserted: 0, withAi: 0, fromPool: 0, failed: 0 };
    const queue = lobbies.values();

    const worker = async () => {
      // All workers read from one queue
      for (const lobby of queue) {
        const ai = Date.now() - startedAt.getTime() < AI_UNTIL_MS && startedAt.getTime() - lobby.seen < DORMANT_MS;
        try {
          // The other deployment may be at the same lobby right now
          const claim = evenIfDone || (await rateLimit(`daily-quests:${lobby.id}`, { maxRequests: 1, windowMs: 10 * 60_000 })).success;
          if (!claim) continue;
          const quests = await generateQuests(QUESTS_PER_LOBBY, { ...(await lobbyBrief(lobby.id)), ctx }, { ai });
          const { count } = await prisma.quest.createMany({
            data: quests.map((q) => ({ ...questFields(q), questType: "DAILY" as const, expiresAt: endOfDay, lobbyId: lobby.id })),
          });
          done.inserted += count;
          done[ai ? "withAi" : "fromPool"]++;
        } catch (err) {
          // One broken lobby must not take the morning from the others
          done.failed++;
          console.error("Daily quests failed for lobby", lobby.id, err instanceof Error ? err.message : err);
        }
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));

    return NextResponse.json({
      success: true,
      lobbies: lobbies.length,
      requestedPerLobby: QUESTS_PER_LOBBY,
      ...done,
      elapsedMs: Date.now() - startedAt.getTime(),
    });
  } catch (err) {
    console.error("AI daily quests cron failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
