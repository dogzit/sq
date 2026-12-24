import { NextResponse } from "next/server";
import { isLobbyMember } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { mongoliaMonthKey } from "@/lib/mongolia-time";
import { monthPhotos } from "@/lib/recap";

/** The photo wall of a month. `team` is a lobby of this user, and without it the wall holds their own photos. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const team = params.get("team");
  const month = params.get("month") ?? mongoliaMonthKey();
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });
  if (team && !(await isLobbyMember(user.id, team))) {
    return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });
  }
  return NextResponse.json(await monthPhotos(user.id, team, month));
}
