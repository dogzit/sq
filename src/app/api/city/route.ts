import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { cityFor } from "@/lib/city";

/** The common goal: how many windows are lit, and which of them are this person's own. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  return NextResponse.json(await cityFor(user.id));
}
