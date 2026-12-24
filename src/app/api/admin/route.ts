import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { deleteLobby, deleteQuest, deleteUser } from "@/lib/admin-delete";
import {
  adminClassroomSchema,
  adminContestSchema,
  adminQuestCreateSchema,
  adminQuestStatusSchema,
  adminShopItemSchema,
  adminUserUpdateSchema,
} from "@/lib/admin-schemas";
import { CLASS_SIZE } from "@/lib/classroom-rules";
import { createContest } from "@/lib/contest";
import { isNotFound, isUniqueViolation } from "@/lib/db-errors";
import { calculateLevel } from "@/lib/economy";
import { createNotification } from "@/lib/notifications";
import { grant } from "@/lib/plus";

/** First problem of a failed parse as a 400 answer. */
function invalid(error: { issues: { message: string; path: PropertyKey[] }[] }) {
  const issue = error.issues[0];
  const field = issue?.path.join(".");
  return NextResponse.json(
    { error: [field, issue?.message].filter(Boolean).join(": ") || "Буруу хүсэлт" },
    { status: 400 }
  );
}

// GET: Dashboard stats + data
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const [
    userCount,
    lobbyCount,
    questCount,
    submissionCount,
    shopItemCount,
    pendingTriviaCount,
    openReportCount,
    pendingSubmissionCount,
    pendingQuestTemplateCount,
    activeQuestCount,
    last24hUserCount,
    last24hSubmissionCount,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.lobby.count(),
    prisma.quest.count(),
    prisma.questSubmission.count(),
    prisma.shopItem.count(),
    prisma.triviaQuestion.count({ where: { status: "PENDING" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.questSubmission.count({ where: { vetoStatus: "PENDING" } }),
    prisma.questTemplate.count({ where: { status: "PENDING" } }),
    prisma.quest.count({ where: { status: "ACTIVE", expiresAt: { gt: new Date() } } }),
    prisma.user.count({ where: { createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
    prisma.questSubmission.count({ where: { createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
  ]);

  const recentUsers = await prisma.user.findMany({
    take: 50,
    orderBy: { createdAt: "desc" },
    select: { id: true, username: true, displayName: true, email: true, xp: true, coins: true, level: true, streak: true, createdAt: true, emailVerified: true, plusUntil: true },
  });

  const activeQuests = await prisma.quest.findMany({
    where: { status: "ACTIVE", expiresAt: { gt: new Date() } },
    include: { lobby: { select: { name: true } }, _count: { select: { submissions: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const shopItems = await prisma.shopItem.findMany({
    include: { _count: { select: { purchases: true } } },
    orderBy: { createdAt: "desc" },
  });

  const lobbies = await prisma.lobby.findMany({
    include: {
      owner: { select: { displayName: true, username: true } },
      _count: { select: { members: true, quests: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const [classRequests, schools, classes, contests] = await Promise.all([
    prisma.lobby.findMany({
      where: { kind: "CLASSROOM", isActive: true, checkNote: { not: null } },
      orderBy: { updatedAt: "asc" },
      select: {
        id: true,
        name: true,
        school: true,
        checkNote: true,
        updatedAt: true,
        owner: { select: { id: true, username: true, displayName: true, avatarUrl: true, email: true } },
      },
    }),
    prisma.lobby.findMany({ where: { approvedAt: { not: null } }, distinct: ["school"], orderBy: { school: "asc" }, select: { school: true } }),
    prisma.lobby.findMany({
      where: { approvedAt: { not: null }, isActive: true },
      orderBy: [{ school: "asc" }, { name: "asc" }],
      select: { id: true, name: true, school: true, _count: { select: { members: true } } },
    }),
    prisma.contest.findMany({
      orderBy: { first: "desc" },
      take: 30,
      select: { id: true, title: true, first: true, last: true, finishedAt: true, classes: { orderBy: [{ school: "asc" }, { name: "asc" }], select: { name: true, school: true } } },
    }),
  ]);

  // ── Quick previews for the notification bell ──
  const [pendingSubmissions, pendingQuestTemplates, pendingTrivia] = await Promise.all([
    prisma.questSubmission.findMany({
      where: { vetoStatus: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        createdAt: true,
        mediaType: true,
        user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        quest: { select: { id: true, title: true } },
      },
    }),
    prisma.questTemplate.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        createdAt: true,
        creator: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
    }),
    prisma.triviaQuestion.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        question: true,
        createdAt: true,
        creator: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
    }),
  ]);

  return NextResponse.json({
    stats: {
      userCount,
      lobbyCount,
      questCount,
      submissionCount,
      shopItemCount,
      pendingTriviaCount,
      openReportCount,
      pendingSubmissionCount,
      pendingQuestTemplateCount,
      classRequestCount: classRequests.length,
      activeQuestCount,
      last24hUserCount,
      last24hSubmissionCount,
    },
    inbox: {
      classRequests,
      pendingSubmissions,
      pendingQuestTemplates,
      pendingTrivia,
    },
    recentUsers,
    activeQuests,
    shopItems,
    lobbies,
    schools: schools.map((s) => s.school),
    classes: classes.map(({ _count, ...c }) => ({ ...c, members: _count.members })),
    contests,
  });
}

// DELETE: Delete resources
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const { type, id } = await request.json().catch(() => ({}));
  if (typeof id !== "string" || !id) {
    return NextResponse.json({ error: "id шаардлагатай" }, { status: 400 });
  }

  try {
    switch (type) {
      case "user": {
        // Don't allow deleting yourself
        if (id === user.id) return NextResponse.json({ error: "Өөрийгөө устгах боломжгүй" }, { status: 400 });
        await deleteUser(id, user.id);
        return NextResponse.json({ deleted: true });
      }
      case "quest": {
        await deleteQuest(id);
        return NextResponse.json({ deleted: true });
      }
      case "shopItem": {
        // Players paid for it, so an item someone owns cannot be deleted
        const owners = await prisma.userShopItem.count({ where: { shopItemId: id } });
        if (owners > 0) {
          return NextResponse.json({ error: `${owners} удаа худалдаж авсан тул устгах боломжгүй` }, { status: 409 });
        }
        await prisma.shopItem.delete({ where: { id } });
        return NextResponse.json({ deleted: true });
      }
      case "lobby": {
        await deleteLobby(id);
        return NextResponse.json({ deleted: true });
      }
      case "contest": {
        // The quests, their XP and the prizes that were won stay
        await prisma.contest.delete({ where: { id } });
        return NextResponse.json({ deleted: true });
      }
      default:
        return NextResponse.json({ error: "Тодорхойгүй төрөл" }, { status: 400 });
    }
  } catch (e) {
    if (isNotFound(e)) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
    throw e;
  }
}

// PUT: Update resources
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const body = (await request.json().catch(() => null)) ?? {};
  const { type } = body;

  try {
    switch (type) {
      case "user": {
        const parsed = adminUserUpdateSchema.safeParse(body);
        if (!parsed.success) return invalid(parsed.error);
        const { id, xp, coins, streak } = parsed.data;
        const updated = await prisma.user.update({
          where: { id },
          data: {
            ...(xp !== undefined && { xp, level: calculateLevel(xp) }),
            ...(coins !== undefined && { coins }),
            // A streak without a recent day behind it would count as lost
            ...(streak !== undefined && { streak, lastStreakDate: streak > 0 ? new Date(`${mongoliaDateKey()}T00:00:00Z`) : null }),
          },
          select: { id: true, username: true, displayName: true, xp: true, coins: true, level: true, streak: true },
        });
        return NextResponse.json({ updated });
      }
      case "quest": {
        const parsed = adminQuestStatusSchema.safeParse(body);
        if (!parsed.success) return invalid(parsed.error);
        const { id, status } = parsed.data;
        const updated = await prisma.quest.update({ where: { id }, data: { status } });
        return NextResponse.json({ updated });
      }
      case "classroom": {
        const parsed = adminClassroomSchema.safeParse(body);
        if (!parsed.success) return invalid(parsed.error);
        const { id, approve, name, school, reason } = parsed.data;
        const { count } = await prisma.lobby.updateMany({
          where: { id, kind: "CLASSROOM", checkNote: { not: null } },
          // How to check it is personal data, and it has done its work
          data: approve ? { name, school, checkNote: null, approvedAt: new Date(), maxMembers: CLASS_SIZE } : { checkNote: null },
        });
        if (count === 0) return NextResponse.json({ error: "Аль хэдийн шийдсэн байна" }, { status: 409 });
        const { ownerId } = await prisma.lobby.findUniqueOrThrow({ where: { id }, select: { ownerId: true } });
        createNotification({
          userId: ownerId,
          type: approve ? "class_approved" : "class_rejected",
          title: approve ? `🏫 «${name}» анги баталгаажлаа` : `«${name}» ангийг баталж чадсангүй`,
          body: approve ? `Одоо ${CLASS_SIZE} хүн орно. Зурагт хуудсаа хэвлээд ангидаа хадаарай` : reason || "Яаж шалгахыг тодорхой бичээд дахин илгээгээрэй",
          metadata: { lobbyId: id },
        }).catch(() => {});
        return NextResponse.json({ updated: true });
      }
      case "PLUS_30":
      case "PARTY_PASS_30": {
        if (typeof body.id !== "string") return NextResponse.json({ error: "id шаардлагатай" }, { status: 400 });
        await prisma.$transaction((tx) => grant(tx, type, { userId: body.id, lobbyId: body.id }));
        return NextResponse.json({ granted: true });
      }
      case "shopItem": {
        if (typeof body.id !== "string") {
          return NextResponse.json({ error: "id шаардлагатай" }, { status: 400 });
        }
        const parsed = adminShopItemSchema.safeParse(body);
        if (!parsed.success) return invalid(parsed.error);
        const updated = await prisma.shopItem.update({ where: { id: body.id }, data: parsed.data });
        return NextResponse.json({ updated });
      }
      default:
        return NextResponse.json({ error: "Тодорхойгүй төрөл" }, { status: 400 });
    }
  } catch (e) {
    if (isNotFound(e)) return NextResponse.json({ error: "Олдсонгүй" }, { status: 404 });
    if (isUniqueViolation(e)) return NextResponse.json({ error: "Ийм нэртэй item байна" }, { status: 409 });
    throw e;
  }
}

// POST: Create resources
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ error: "Хандах эрхгүй байна" }, { status: 403 });

  const body = (await request.json().catch(() => null)) ?? {};
  const { type } = body;

  switch (type) {
    case "shopItem": {
      const parsed = adminShopItemSchema.safeParse(body);
      if (!parsed.success) return invalid(parsed.error);
      const existing = await prisma.shopItem.findUnique({ where: { name: parsed.data.name } });
      if (existing) return NextResponse.json({ error: "Ийм нэртэй item байна" }, { status: 409 });
      const item = await prisma.shopItem.create({
        data: { ...parsed.data, iconEmoji: parsed.data.iconEmoji || "🎁" },
      });
      return NextResponse.json({ item });
    }
    case "contest": {
      const parsed = adminContestSchema.safeParse(body);
      if (!parsed.success) return invalid(parsed.error);
      const made = await createContest(parsed.data);
      return "error" in made ? NextResponse.json(made, { status: 409 }) : NextResponse.json({ contest: made });
    }
    case "quest": {
      const parsed = adminQuestCreateSchema.safeParse(body);
      if (!parsed.success) return invalid(parsed.error);
      const { expiresInHours, bonusClass, ...fields } = parsed.data;
      const lobby = await prisma.lobby.findUnique({ where: { id: fields.lobbyId }, select: { id: true } });
      if (!lobby) return NextResponse.json({ error: "Баг олдсонгүй" }, { status: 404 });
      const quest = await prisma.quest.create({
        data: {
          ...fields,
          bonusClass: bonusClass && bonusClass !== "NONE" ? bonusClass : null,
          expiresAt: new Date(Date.now() + expiresInHours * 60 * 60 * 1000),
        },
        include: { lobby: { select: { name: true } }, _count: { select: { submissions: true } } },
      });
      return NextResponse.json({ quest });
    }
    default:
      return NextResponse.json({ error: "Тодорхойгүй төрөл" }, { status: 400 });
  }
}
