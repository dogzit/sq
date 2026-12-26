import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { onTheirWay } from "@/lib/classroom";
import { isMinor } from "@/lib/legal";
import { isCamping } from "@/lib/safe-mode";
import { secretBriefs } from "@/lib/secret";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ lobbyId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { lobbyId } = await params;

  const member = await prisma.lobbyMember.findUnique({
    where: { userId_lobbyId: { userId: user.id, lobbyId } },
  });
  if (!member) return NextResponse.json({ error: "Гишүүн биш байна" }, { status: 403 });

  const [lobby, secrets] = await Promise.all([
    prisma.lobby.findUnique({
      where: { id: lobbyId },
      include: {
        owner: { select: { id: true, username: true, displayName: true, avatarUrl: true, equippedFrameValue: true } },
        members: {
          include: {
            user: { select: { id: true, username: true, displayName: true, avatarUrl: true, xp: true, level: true, equippedFrameValue: true, equippedTitle: true, isSafeMode: true, safeModeExpires: true, birthDate: true } },
          },
          orderBy: { xpInLobby: "desc" },
        },
        quests: {
          where: { status: "ACTIVE", expiresAt: { gt: new Date() } },
          orderBy: { expiresAt: "asc" },
          take: 10,
        },
      },
    }),
    secretBriefs(user.id, lobbyId),
  ]);

  if (!lobby) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });

  const members = lobby.members.map(({ user: u, ...m }) => {
    const { isSafeMode, safeModeExpires, birthDate, ...rest } = u;
    // Only the owner names a second leader, and in a class only a grown-up can be one
    const mayLead = member.role === "OWNER" && m.role !== "OWNER" && (lobby.kind !== "CLASSROOM" || !isMinor(birthDate));
    return { ...m, mayLead, user: { ...rest, isCamping: isCamping({ isSafeMode, safeModeExpires }) } };
  });

  const { checkNote, code, ...shown } = lobby;
  const leads = member.role !== "MEMBER";
  // In a class only its teacher hands out the code and sees how many are still on their way
  const classroom = lobby.kind === "CLASSROOM" ? { asked: !!checkNote, onTheirWay: leads ? await onTheirWay(code) : null } : null;

  return NextResponse.json({ lobby: { ...shown, code: classroom && !leads ? null : code, classroom, members, secret: secrets.get(lobbyId) ?? null } });
}
