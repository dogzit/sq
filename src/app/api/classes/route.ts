import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rankClasses } from "@/lib/classroom";

/** The classes of this week. Names of classes and schools, and never the name of a person. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  return NextResponse.json({ classes: await rankClasses() });
}
