import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { PairError } from "@/lib/pair";

type User = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** The part all pair routes share: sign-in, reading the body, and turning a PairError into an answer. */
export function pairRoute(work: (user: User, body: unknown) => Promise<object | void>) {
  return async (request: Request) => {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
    const body = request.method === "GET" ? null : await request.json().catch(() => null);
    try {
      return NextResponse.json((await work(user, body)) ?? { ok: true });
    } catch (e) {
      if (e instanceof PairError) return NextResponse.json({ error: e.message }, { status: e.status });
      throw e;
    }
  };
}
