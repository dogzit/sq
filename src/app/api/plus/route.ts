import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { personalQuota } from "@/lib/personal-quest";
import { canBuy, isActive, paymentsFrom, paymentsOn, settleRecent } from "@/lib/plus";
import { keepAlive } from "@/lib/keep-alive";
import { qpayReady } from "@/lib/qpay";

/** Everything the Plus and personal quest pages show. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  // Someone who paid and closed the page before QPay answered comes back here
  keepAlive(settleRecent(user.id));
  const plus = isActive(user.plusUntil);
  const [quota, quest, lobbies] = await Promise.all([
    personalQuota(user.id, plus),
    prisma.quest.findFirst({
      where: { forUserId: user.id, status: "ACTIVE", expiresAt: { gt: new Date() }, submissions: { none: {} } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.lobby.findMany({
      // The pass picks a theme for the AI, and the quests of a class are written by hand
      where: { isActive: true, kind: "TEAM", members: { some: { userId: user.id } } },
      select: { id: true, name: true, passUntil: true, questTheme: true, bossLook: true, members: { where: { userId: user.id }, select: { role: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return NextResponse.json({
    paymentsOn: paymentsOn(),
    canBuy: canBuy(user),
    freeUntil: qpayReady() && !paymentsOn() ? paymentsFrom() : null,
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
