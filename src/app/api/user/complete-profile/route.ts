import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { checkAchievements } from "@/lib/achievements";
import { completeProfileSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const parsed = completeProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }
  const { phone, interests, bio, town } = parsed.data;

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      // The birth date is given once, with the terms. Changing it later would get around the parent.
      // The form no longer asks for a phone number. Keep an old one unless it is sent.
      ...(phone !== undefined && { phone: phone || null }),
      interests,
      bio: bio || null,
      town,
      isProfileComplete: true,
    },
    select: {
      id: true,
      isProfileComplete: true,
      birthDate: true,
      phone: true,
      interests: true,
      bio: true,
    },
  });

  // checkAchievements is idempotent via unlockedIds dedup, so always run.
  // Fixes users whose profile was already complete before the achievement was seeded.
  const unlocked = await checkAchievements(user.id, { profileCompleted: true });

  return NextResponse.json({ ...updated, unlockedAchievements: unlocked });
}
