import { NextResponse } from "next/server";
import { getDayContext } from "@/lib/quest-context";

/** Weather of a town for the home scene. The same answer for everyone who asks for that town. */
export async function GET(request: Request) {
  const { weather, occasion } = await getDayContext([new URL(request.url).searchParams.get("town")]);
  return NextResponse.json(
    { weather, occasion },
    { headers: { "Cache-Control": "private, max-age=900" } },
  );
}
