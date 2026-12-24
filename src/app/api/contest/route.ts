import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { contestFor } from "@/lib/contest";

/** The contest of this person's class: names of schools and classes, and never the name of a student. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  return NextResponse.json({ contest: await contestFor(user.id) });
}
