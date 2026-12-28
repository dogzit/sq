import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ASK_ERRORS, askGuardian } from "@/lib/consent";
import { prisma } from "@/lib/db";
import { LEGAL_VERSION, isMinor, needsParent } from "@/lib/legal";
import { joinWaiting } from "@/lib/lobbies";
import { consentSchema, guardianProblem } from "@/lib/validations";

/** Agree to the terms, and under 18 name a parent. Used by accounts that were never asked, and to ask the parent again. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (user.need === "suspended") return NextResponse.json({ error: "Бүртгэл түр хаагдсан байна" }, { status: 403 });

  const parsed = consentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const birthDate = user.birthDate ?? parsed.data.birthDate;
  if (!birthDate) return NextResponse.json({ error: "Төрсөн өдрөө сонгоно уу" }, { status: 400 });

  const minor = isMinor(birthDate) && !user.isAdmin;
  if (minor && user.need === "guardian" && user.guardian?.status === "REFUSED") {
    return NextResponse.json({ error: ASK_ERRORS.answered.error }, { status: ASK_ERRORS.answered.status });
  }
  const asks = minor && needsParent(birthDate) && (user.guardian?.status ?? "PENDING") === "PENDING";
  const guardianEmail = parsed.data.guardianEmail ?? user.guardian?.email;
  const problem = asks ? guardianProblem(birthDate, user.email, guardianEmail) : null;
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  if (user.need === "terms") {
    await prisma.user.update({
      where: { id: user.id },
      data: { birthDate, termsVersion: LEGAL_VERSION, termsAcceptedAt: new Date() },
    });
  }
  if (asks && guardianEmail) {
    const result = await askGuardian(user, guardianEmail);
    if (result !== "sent") return NextResponse.json({ error: ASK_ERRORS[result].error }, { status: ASK_ERRORS[result].status });
  }
  // Nothing is missing any more: finish the team link that brought them here
  const now = await getSessionUser();
  if (now && !now.need) await joinWaiting(user.id);
  return NextResponse.json({ ok: true });
}
