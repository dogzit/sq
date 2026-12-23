import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isUniqueViolation } from "@/lib/db-errors";
import { albumCreateSchema } from "@/lib/validations";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const albums = await prisma.album.findMany({
    where: { userId: user.id },
    include: {
      photos: {
        include: {
          submission: {
            include: {
              user: { select: { id: true, username: true, displayName: true } },
              quest: { select: { title: true } },
            },
          },
        },
        orderBy: { order: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ albums });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const parsed = albumCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }
  const { title } = parsed.data;
  const submissionIds = [...new Set(parsed.data.submissionIds)];

  // Only the user's own approved photos, and each photo in one album at most
  const usable = await prisma.questSubmission.findMany({
    where: {
      id: { in: submissionIds },
      userId: user.id,
      vetoStatus: "APPROVED",
      albumPhoto: null,
    },
    select: { id: true, mediaUrl: true, mediaType: true },
  });
  if (usable.length !== submissionIds.length) {
    return NextResponse.json(
      { error: "Зөвхөн өөрийн батлагдсан, өөр album-д ороогүй зураг сонгоно уу" },
      { status: 400 }
    );
  }
  const byId = new Map(usable.map((s) => [s.id, s]));
  const cover = submissionIds.map((id) => byId.get(id)).find((s) => s?.mediaType === "IMAGE");

  try {
    const album = await prisma.album.create({
      data: {
        title,
        coverUrl: cover?.mediaUrl ?? null,
        userId: user.id,
        photos: {
          create: submissionIds.map((id, i) => ({ submissionId: id, order: i })),
        },
      },
      include: {
        photos: {
          include: { submission: true },
          orderBy: { order: "asc" },
        },
      },
    });
    return NextResponse.json({ album }, { status: 201 });
  } catch (e) {
    if (isUniqueViolation(e)) {
      return NextResponse.json({ error: "Зарим зураг өөр album-д орсон байна" }, { status: 409 });
    }
    throw e;
  }
}
