import { NextResponse } from "next/server";
import { getDayContext } from "@/lib/quest-context";

/** City weather for the home scene. The same answer for everyone. */
export async function GET() {
  const { weather, occasion } = await getDayContext();
  return NextResponse.json(
    { weather, occasion },
    { headers: { "Cache-Control": "private, max-age=900" } },
  );
}
