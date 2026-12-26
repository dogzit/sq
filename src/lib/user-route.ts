import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { Refusal } from "@/lib/refusal";

type User = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** The part that the routes of pairs and secret friends share: sign-in, reading the body, and turning a Refusal into an answer. */
export function userRoute(work: (user: User, body: unknown, query: URLSearchParams) => Promise<object | void>) {
  return async (request: Request) => {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
    const body = request.method === "GET" ? null : await request.json().catch(() => null);
    try {
      return NextResponse.json((await work(user, body, new URL(request.url).searchParams)) ?? { ok: true });
    } catch (e) {
      if (e instanceof Refusal) return NextResponse.json({ error: e.message }, { status: e.status });
      throw e;
    }
  };
}
