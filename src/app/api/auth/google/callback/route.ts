import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hashPassword, startSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FLOW, SIGNUP, finishGoogle, openFlow, sealPerson } from "@/lib/google";
import { joinQuery } from "@/lib/invite-rules";
import { findUserByEmail } from "@/lib/otp";
import { rateLimitByIp } from "@/lib/rate-limit";

/** Google sends the person back here. */
export async function GET(request: Request) {
  const go = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const { success } = await rateLimitByIp(request, "google-back", { maxRequests: 150, windowMs: 10 * 60_000 });
  if (!success) return go("/login?google=again");

  const jar = await cookies();
  const params = new URL(request.url).searchParams;
  const flow = await openFlow(jar.get(FLOW.name)?.value);
  // Delete with the path it was set for, otherwise the browser keeps it
  jar.set(FLOW.name, "", { ...FLOW.options, maxAge: 0 });
  // Without the same cookie it is not the person who started this
  if (!flow || params.get("state") !== flow.state) return go("/login?google=again");

  const link = joinQuery(flow.join, flow.by);
  const back = (reason: string) => go(`/login${link ? `${link}&` : "?"}google=${reason}`);
  const code = params.get("code");
  // They pressed "Cancel" at Google
  if (!code) return go(`/login${link}`);
  const person = await finishGoogle(request, code, flow);
  if (!person) return back("again");

  const linked = await prisma.user.findUnique({ where: { googleId: person.sub } });
  if (!linked && !person.ownsEmail) return back("other");
  const user = linked ?? (await findUserByEmail(person.email));
  if (!user) {
    jar.set(SIGNUP.name, await sealPerson(person), SIGNUP.options);
    return go(`/register/google${link}`);
  }
  // The address belonged to another Google account when this player signed up
  if (user.googleId && user.googleId !== person.sub) return back("other");

  const known = await prisma.user.update({
    where: { id: user.id },
    data: {
      googleId: person.sub,
      lastActiveAt: new Date(),
      // Whoever opened this account never proved the address. Their password and their sessions end here.
      ...(!user.emailVerified && { emailVerified: true, passwordHash: await hashPassword(randomBytes(32).toString("base64url")), sessionVersion: { increment: 1 } }),
    },
  });
  await startSession(known);
  return go(flow.join ? `/join/${flow.join}` : flow.next || "/dashboard");
}
