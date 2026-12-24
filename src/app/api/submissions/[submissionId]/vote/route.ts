import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLobbyMember } from "@/lib/access";
import { checkAchievements } from "@/lib/achievements";
import { keepAlive } from "@/lib/keep-alive";
import { createNotification } from "@/lib/notifications";
import {
  announceVerdict,
  applyVerdict,
  lockSubmission,
  resolveExpiredSubmissions,
  statusFromVotes,
} from "@/lib/submissions";

const VOTE_COINS = 2;

class VoteError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { submissionId } = await params;
  const { verdict } = await request.json().catch(() => ({})); // "APPROVE" or "REJECT"

  if (verdict !== "APPROVE" && verdict !== "REJECT") {
    return NextResponse.json({ error: "Буруу санал" }, { status: 400 });
  }

  const target = await prisma.questSubmission.findUnique({
    where: { id: submissionId },
    select: { userId: true, questId: true, quest: { select: { lobbyId: true } } },
  });
  if (!target) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });

  const { lobbyId } = target.quest;
  if (!lobbyId) {
    return NextResponse.json({ error: "Нийтийн quest-д санал хураалт байхгүй" }, { status: 400 });
  }
  if (!(await isLobbyMember(user.id, lobbyId))) {
    return NextResponse.json({ error: "Та энэ lobby-д гишүүн биш байна" }, { status: 403 });
  }
  if (target.userId === user.id) {
    return NextResponse.json({ error: "Өөрийнхөө илгээлтэд санал өгөх боломжгүй" }, { status: 400 });
  }

  // A closed vote is settled first, so the answer below reports the final state.
  await resolveExpiredSubmissions({ questId: target.questId });

  let changed: boolean;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const sub = await lockSubmission(tx, submissionId);
      if (!sub) throw new VoteError("Олдсонгүй", 404);
      // Votes can change while the window is open, even after a majority. Then the result is final.
      if (!sub.vetoDeadline || sub.vetoDeadline <= new Date()) {
        throw new VoteError("Санал хураалт дууссан", 409);
      }

      const existingVote = await tx.vetoVote.findUnique({
        where: { voterId_submissionId: { voterId: user.id, submissionId } },
      });
      if (existingVote?.verdict === verdict) {
        throw new VoteError("Аль хэдийн санал өгсөн байна", 409);
      }

      const field = verdict === "APPROVE" ? "approveCount" : "rejectCount";
      const other = verdict === "APPROVE" ? "rejectCount" : "approveCount";
      if (existingVote) {
        await tx.vetoVote.update({ where: { id: existingVote.id }, data: { verdict } });
      } else {
        await tx.vetoVote.create({ data: { verdict, voterId: user.id, submissionId } });
        // Voter earns coins on first-time vote only (no farming via vote-flipping,
        // and none on a re-vote after the photo was replaced)
        if (sub.revision === 0) {
          await tx.user.update({
            where: { id: user.id },
            data: { coins: { increment: VOTE_COINS } },
          });
        }
      }

      const counts = await tx.questSubmission.update({
        where: { id: submissionId },
        data: {
          [field]: { increment: 1 },
          ...(existingVote ? { [other]: { decrement: 1 } } : {}),
        },
        select: { approveCount: true, rejectCount: true },
      });

      const eligibleVoters = await tx.lobbyMember.count({
        where: { lobbyId, userId: { not: sub.userId } },
      });
      const outcome = await applyVerdict(tx, sub, statusFromVotes(counts, eligibleVoters));
      return { outcome, changed: !!existingVote };
    });
    changed = result.changed;
    announceVerdict(result.outcome);
  } catch (e) {
    if (e instanceof VoteError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  // Notify the submission owner about who voted (single notification per voter+sub).
  createNotification({
    userId: target.userId,
    type: verdict === "APPROVE" ? "vote_approve" : "vote_reject",
    title:
      verdict === "APPROVE"
        ? `${user.displayName} approve дарлаа`
        : `${user.displayName} reject дарлаа`,
    body: changed
      ? `Submission дээрх саналаа ${verdict === "APPROVE" ? "approve" : "reject"} болгож сольсон.`
      : `Submission дээр чинь санал өглөө.`,
    metadata: {
      submissionId,
      questId: target.questId,
      voterId: user.id,
      voterUsername: user.username,
      verdict,
    },
    fromUserId: user.id,
  }).catch(() => {});

  keepAlive(checkAchievements(user.id, { votesCast: 1 }));

  return NextResponse.json({ success: true, changed, verdict });
}
