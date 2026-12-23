import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { personalQuota } from "@/lib/personal-quest";
import { isActive, paymentsOn } from "@/lib/plus";

/** Everything the Plus and personal quest pages show. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const plus = isActive(user.plusUntil);
  const [quota, quest, lobbies] = await Promise.all([
    personalQuota(user.id, plus),
    prisma.quest.findFirst({
      where: { forUserId: user.id, status: "ACTIVE", expiresAt: { gt: new Date() }, submissions: { none: {} } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.lobby.findMany({
      where: { isActive: true, members: { some: { userId: user.id } } },
      select: { id: true, name: true, passUntil: true, questTheme: true, bossLook: true, members: { where: { userId: user.id }, select: { role: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return NextResponse.json({
    paymentsOn: paymentsOn(),
    plus: { active: plus, until: user.plusUntil },
    personal: { ...quota, quest },
    lobbies: lobbies.map(({ members, passUntil, ...l }) => ({
      ...l,
      canManage: members[0]?.role === "OWNER" || members[0]?.role === "ADMIN",
      active: isActive(passUntil),
      until: passUntil,
    })),
  });
}
