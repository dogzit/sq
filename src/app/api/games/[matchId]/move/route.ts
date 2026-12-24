import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import {
  applyMove,
  GameState,
  initState,
  viewForPlayer,
} from "@/lib/games-engine";
import { expireStaleMatches, payoutWinner, refundBet } from "@/lib/games";
import { checkAchievements } from "@/lib/achievements";
import { keepAlive } from "@/lib/keep-alive";
import { pushToUser, pushToUsers } from "@/lib/realtime";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { matchId } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });

  await expireStaleMatches(user.id);

  // Both players can move at the same moment. The version check lets one write through;
  // the other reads the new state and applies its move on top of it.
  for (let attempt = 0; attempt < 3; attempt++) {
    const match = await prisma.gameMatch.findUnique({ where: { id: matchId } });
    if (!match) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
    if (match.hostId !== user.id && match.guestId !== user.id) {
      return NextResponse.json({ error: "Эрх алга" }, { status: 403 });
    }
    if (match.status !== "ACTIVE") {
      return NextResponse.json({ error: "Энэ тоглолт дууссан байна" }, { status: 400 });
    }

    const current: GameState =
      (match.state as GameState | null) ?? initState(match.gameType, match.hostId);

    const next = applyMove(current, user.id, body.move, match.hostId, match.guestId);
    if (!next) return NextResponse.json({ error: "Одоо чиний ээлж биш, эсвэл ийм нүүдэл байхгүй" }, { status: 400 });

    const winnerId = next.done && !next.draw ? next.winnerId : null;
    const saved = await prisma.$transaction(async (tx) => {
      const write = await tx.gameMatch.updateMany({
        where: { id: matchId, status: "ACTIVE", version: match.version },
        data: {
          state: next as never,
          version: { increment: 1 },
          lastMoveAt: new Date(),
          ...(next.done
            ? { status: "COMPLETED" as const, winnerId, isDraw: next.draw, endedAt: new Date() }
            : {}),
        },
      });
      if (write.count === 0) return false;

      if (next.done) {
        if (winnerId) await payoutWinner(tx, winnerId, match.betAmount);
        else await refundBet(tx, match.hostId, match.guestId, match.betAmount);
      }
      return true;
    });
    if (!saved) continue;

    if (next.done) {
      if (winnerId) keepAlive(checkAchievements(winnerId, { gameWon: true }));
      const result = {
        matchId,
        state: next,
        winnerId,
        draw: next.draw,
        payout: match.betAmount * 2,
      };
      // Notify both players coin balance changed
      const players = [match.hostId, match.guestId];
      pushToUsers(players, "coins:changed", {});
      pushToUsers(players, "match:end", result);
      return NextResponse.json({ ok: true, done: true, result });
    }

    // Push per-player view (so RPS opponent's move stays hidden until both move)
    pushToUser(match.hostId, "match:state", { ...viewForPlayer(next, match.hostId), matchId });
    pushToUser(match.guestId, "match:state", { ...viewForPlayer(next, match.guestId), matchId });

    return NextResponse.json({ ok: true, done: false, state: viewForPlayer(next, user.id) });
  }

  return NextResponse.json({ error: "Дахин оролдоно уу" }, { status: 409 });
}
