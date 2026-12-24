import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { generateQuests } from "@/lib/ai-quest";
import { PERSONAL_QUEST_MS, personalQuota } from "@/lib/personal-quest";
import { FREE_MINUTES, isMood } from "@/lib/plans";
import { isActive } from "@/lib/plus";
import { questFields } from "@/lib/quests";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

/** A quest for one person, written for this moment: free time, mood, interests and today's weather. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const minutes = FREE_MINUTES.find((m) => m === body?.minutes);
  if (!minutes || !isMood(body?.mood)) return NextResponse.json({ error: "Хугацаа, сэтгэл санаагаа сонгоно уу" }, { status: 400 });

  const plus = isActive(user.plusUntil);
  const full = NextResponse.json({ error: plus ? "Өнөөдрийн хувийн quest-ээ авчихсан. Маргааш шинэ нь ирнэ" : "Энэ долоо хоногийн хувийн quest-ээ авчихсан" }, { status: 409 });
  if (!(await personalQuota(user.id, plus)).left) return full;
  // Each try costs an AI call
  if (!(await rateLimit(`personal-quest:${user.id}`, { maxRequests: 3, windowMs: 60_000 })).success) {
    return NextResponse.json({ error: "Түр хүлээгээд дахин оролдоно уу" }, { status: 429 });
  }

  const recent = await prisma.quest.findMany({
    // What this person already sees or has done, so the new one is really new
    where: {
      OR: [
        { forUserId: user.id },
        { submissions: { some: { userId: user.id } } },
        { status: "ACTIVE", lobby: { members: { some: { userId: user.id } } } },
      ],
    },
    select: { title: true },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  const [written] = await generateQuests(1, {
    members: 1,
    interests: user.interests,
    towns: [user.town],
    recentTitles: recent.map((q) => q.title),
    mood: body.mood,
    maxMinutes: minutes,
  });

  const quest = await prisma.$transaction(async (tx) => {
    // The row lock makes a second tap wait, and then it finds the quota used
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
    if (!(await personalQuota(user.id, plus, tx)).left) return null;
    return tx.quest.create({
      data: {
        ...questFields(written),
        // Personal quests pay nothing, so Plus never buys an advantage
        xpReward: 0,
        coinReward: 0,
        bonusClass: null,
        questType: "DAILY",
        forUserId: user.id,
        expiresAt: new Date(Date.now() + PERSONAL_QUEST_MS),
      },
    });
  });
  return quest ? NextResponse.json({ quest }, { status: 201 }) : full;
}
