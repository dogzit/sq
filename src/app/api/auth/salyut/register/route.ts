import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { registerProven } from "@/lib/proven-signup";
import { rateLimitByIp } from "@/lib/rate-limit";
import { SALYUT_SIGNUP, openSalyutSignup } from "@/lib/salyut";

/** The rest of a sign-up from Salyut. The email comes from the cookie, never from the form, and needs no code. */
export async function POST(request: Request) {
  // Generous for the same reason as in ../route.ts
  const { success } = await rateLimitByIp(request, "register-salyut", { maxRequests: 3000, windowMs: 10 * 60_000 });
  if (!success) return NextResponse.json({ error: "Хэт олон оролдлого. Түр хүлээнэ үү." }, { status: 429 });

  const jar = await cookies();
  const person = await openSalyutSignup(jar.get(SALYUT_SIGNUP.name)?.value);
  if (!person) return NextResponse.json({ error: "Хугацаа дууссан байна. Salyut дээрх товчийг дахин дараарай" }, { status: 401 });

  const answer = await registerProven(request, person.email, { salyutId: person.sub });
  if (answer.ok) jar.delete(SALYUT_SIGNUP.name);
  return answer;
}
