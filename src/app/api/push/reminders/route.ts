import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** Switch the morning and evening reminders on or off. Everything else keeps coming. */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  const { on } = (await request.json().catch(() => null)) ?? {};
  if (typeof on !== "boolean") return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });
  await prisma.user.update({ where: { id: user.id }, data: { reminders: on } });
  return NextResponse.json({ on });
}
