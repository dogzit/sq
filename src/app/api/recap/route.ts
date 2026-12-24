import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getRecap } from "@/lib/recap";

/** Numbers for the weekly cards */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  return NextResponse.json(await getRecap(user.id));
}
