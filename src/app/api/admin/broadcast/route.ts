import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { keepAlive } from "@/lib/keep-alive";
import { sendPushToUsers } from "@/lib/push";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  }

  const { title, body, lobbyId } = await req.json().catch(() => ({}));
  if (!title || !body) {
    return NextResponse.json({ error: "title болон body шаардлагатай" }, { status: 400 });
  }

  const targetUsers = lobbyId
    ? await prisma.lobbyMember.findMany({
        where: { lobbyId },
        select: { userId: true },
      })
    : await prisma.user.findMany({ where: { suspendedAt: null }, select: { id: true } });

  if (targetUsers.length === 0) {
    return NextResponse.json({ error: "Хэрэглэгч олдсонгүй" }, { status: 400 });
  }

  const result = await prisma.notification.createMany({
    data: targetUsers.map((u) => ({
      type: "ADMIN_BROADCAST",
      title,
      body,
      userId: "userId" in u ? u.userId : u.id,
    })),
  });

  // To the phones as well. Before this, nobody saw a message until they opened the app.
  const ids = targetUsers.map((u) => ("userId" in u ? u.userId : u.id));
  keepAlive(sendPushToUsers(ids, { title, body, url: "/notifications", type: "ADMIN_BROADCAST" }));

  return NextResponse.json({ sent: result.count });
}
