import { NextResponse } from "next/server";
import { alarm } from "@/lib/alarm";

/** Gmail closes for a day after its 500 letters. "In a few minutes" would be a lie then. */
export const isMailFull = (error: unknown) => error instanceof Error && /5\.4\.5|sending limit|daily .*(limit|quota)/i.test(error.message);

export const MAIL_FULL = "Өнөөдөр олон хүн бүртгүүлээд захидал явуулах эрх дууслаа. Маргааш дахин ирээрэй";
export const MAIL_FAILED = "Захидал явуулж чадсангүй. Хэдэн минутын дараа дахин оролдоно уу";

/** The answer when a letter with a code did not go out. Without the code nobody can go on, so it must be told, and the admins hear of it. */
export function mailProblem(place: string, error: unknown): NextResponse {
  alarm(place, error);
  return NextResponse.json({ error: isMailFull(error) ? MAIL_FULL : MAIL_FAILED }, { status: 503 });
}
