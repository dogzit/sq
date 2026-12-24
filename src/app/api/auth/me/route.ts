import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deleteOwnAccount } from "@/lib/admin-delete";
import { getSessionUser, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isActive } from "@/lib/plus";
import { rateLimit } from "@/lib/rate-limit";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  }

  const unclaimedAchievements = await prisma.userAchievement.count({
    where: { userId: user.id, claimed: false },
  });

  return NextResponse.json({
    user: { ...user, plusActive: isActive(user.plusUntil), unclaimedAchievements },
  });
}

/** Delete my own account and everything in it. Needs the password again. */
export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { success } = await rateLimit(`delete-account:${user.id}`, { maxRequests: 5, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const { password } = await request.json().catch(() => ({ password: null }));
  const secret = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!secret || typeof password !== "string" || !(await verifyPassword(password, secret.passwordHash))) {
    return NextResponse.json({ error: "Нууц үг буруу байна" }, { status: 403 });
  }

  if (!(await deleteOwnAccount(user.id))) {
    return NextResponse.json({ error: "Чи цорын ганц админ байна. Эхлээд өөр админ томил." }, { status: 409 });
  }
  (await cookies()).delete("token");
  return NextResponse.json({ success: true });
}
