import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { readTeam } from "@/lib/team-stats";

/** One team in full. */
export async function GET(_request: Request, { params }: { params: Promise<{ lobbyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });
  const team = await readTeam((await params).lobbyId);
  return team ? NextResponse.json(team) : NextResponse.json({ error: "Ийм баг алга" }, { status: 404 });
}
