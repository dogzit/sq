import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { answersLeft, TRIVIA_REWARD } from "@/lib/trivia";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const [answered, left] = await Promise.all([
    prisma.userTriviaAnswer.findMany({
      where: { userId: user.id },
      select: { questionId: true },
    }),
    answersLeft(user.id),
  ]);
  const answeredIds = answered.map((a) => a.questionId);

  const questions = await prisma.triviaQuestion.findMany({
    where: {
      id: { notIn: answeredIds },
      // Our own questions have no author, and "not" alone would leave them out
      OR: [{ creatorId: null }, { creatorId: { not: user.id } }],
      status: "APPROVED",
    },
    orderBy: { createdAt: "desc" },
    take: left,
    select: {
      id: true,
      question: true,
      options: true,
      coinReward: true,
      xpReward: true,
      creator: { select: { displayName: true, username: true, avatarUrl: true } },
    },
  });

  return NextResponse.json({ questions, left });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = (await req.json().catch(() => null)) ?? {};
  const { question, options, correctIndex } = body;

  if (typeof question !== "string" || question.trim().length < 5) {
    return NextResponse.json({ error: "Асуулт хэт богино байна" }, { status: 400 });
  }
  if (question.length > 300) return NextResponse.json({ error: "Асуулт 300 тэмдэгтээс ихгүй" }, { status: 400 });
  if (!Array.isArray(options) || options.length !== 4 || options.some((o) => typeof o !== "string" || !o.trim())) {
    return NextResponse.json({ error: "4 сонголт бүрэн оруулна уу" }, { status: 400 });
  }
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    return NextResponse.json({ error: "Зөв хариулт сонгоно уу" }, { status: 400 });
  }
  if (options.some((o: string) => o.length > 120) || new Set(options.map((o: string) => o.trim().toLowerCase())).size < 4) {
    return NextResponse.json({ error: "Дөрвөн хариулт хоорондоо өөр, 120 тэмдэгтээс ихгүй байна" }, { status: 400 });
  }
  if (!(await rateLimit(`trivia-new:${user.id}`, { maxRequests: 10, windowMs: 24 * 60 * 60_000 })).success) {
    return NextResponse.json({ error: "Өнөөдөр хангалттай асуулт илгээсэн байна. Маргааш үргэлжлүүлээрэй" }, { status: 429 });
  }

  const trimmedQuestion = question.trim();
  const created = await prisma.triviaQuestion.create({
    data: {
      question: trimmedQuestion,
      options: options.map((o: string) => o.trim()),
      correctIndex,
      ...TRIVIA_REWARD,
      creatorId: user.id,
    },
    select: { id: true },
  });

  notifyAdmins({
    excludeUserId: user.id,
    type: "TRIVIA_PENDING",
    title: "🧠 Шинэ асуулт батлах хүлээгдэж байна",
    body: `${user.displayName}: "${trimmedQuestion.slice(0, 60)}${trimmedQuestion.length > 60 ? "…" : ""}"`,
    metadata: { triviaId: created.id, creatorUsername: user.username },
  }).catch(() => {});

  return NextResponse.json({ id: created.id });
}
