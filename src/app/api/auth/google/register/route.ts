import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SIGNUP, googleOn, openPerson } from "@/lib/google";
import { registerProven } from "@/lib/proven-signup";
import { rateLimitByIp } from "@/lib/rate-limit";

/** The rest of a sign-up with Google. The email comes from the cookie, never from the form, and needs no code. */
export async function POST(request: Request) {
  const { success } = await rateLimitByIp(request, "register", { maxRequests: 100, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const jar = await cookies();
  const person = googleOn() ? await openPerson(jar.get(SIGNUP.name)?.value) : null;
  if (!person) return NextResponse.json({ error: "Хугацаа дууссан байна. Google-ээр дахин эхлээрэй" }, { status: 401 });

  const answer = await registerProven(request, person.email, { googleId: person.sub });
  if (answer.ok) jar.delete(SIGNUP.name);
  return answer;
}
