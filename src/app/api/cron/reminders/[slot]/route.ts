import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { remindEvening, remindMorning } from "@/lib/reminders";
import { secretEvening } from "@/lib/secret";

// Vercel Cron, times in Ulaanbaatar: morning 10:00 (days without school), evening 20:00.
// On school days the morning reminder goes out together with the new quests at 07:00.

export const maxDuration = 300;

export async function GET(req: Request, { params }: { params: Promise<{ slot: string }> }) {
  if (!isCronRequest(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { slot } = await params;
  if (slot !== "morning" && slot !== "evening") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (slot === "morning") return NextResponse.json({ sent: await remindMorning() });
  // One that fails must not stop the other
  const jobs = await Promise.allSettled([remindEvening(), secretEvening()]);
  for (const j of jobs) if (j.status === "rejected") console.error("Evening job failed:", j.reason);
  const [sent, secret] = jobs.map((j) => (j.status === "fulfilled" ? j.value : null));
  return NextResponse.json({ sent, secret });
}
