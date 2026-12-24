import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isBlocked } from "@/lib/blocks";
import { checkAchievements } from "@/lib/achievements";
import { keepAlive } from "@/lib/keep-alive";
import { createNotification } from "@/lib/notifications";

// GET — list current user's friendships
// ?status=ACCEPTED → friends, ?status=PENDING → incoming + outgoing requests
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as
    | "PENDING"
    | "ACCEPTED"
    | "DECLINED"
    | "BLOCKED"
    | null;

  const friendships = await prisma.friendship.findMany({
    where: {
      ...(status ? { status } : {}),
      OR: [{ requesterId: user.id }, { addresseeId: user.id }],
    },
    include: {
      requester: {
        select: { id: true, username: true, displayName: true, avatarUrl: true, level: true, xp: true, coins: true, equippedFrameValue: true },
      },
      addressee: {
        select: { id: true, username: true, displayName: true, avatarUrl: true, level: true, xp: true, coins: true, equippedFrameValue: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ friendships });
}

// POST — send friend request { addresseeId }
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Нэвтэрнэ үү" }, { status: 401 });

  const { addresseeId } = await request.json().catch(() => ({}));
  if (!addresseeId || typeof addresseeId !== "string") {
    return NextResponse.json({ error: "Хүнээ сонгоно уу" }, { status: 400 });
  }
  if (addresseeId === user.id) {
    return NextResponse.json({ error: "Өөртөө хүсэлт илгээх боломжгүй" }, { status: 400 });
  }

  const addressee = await prisma.user.findUnique({ where: { id: addresseeId } });
  if (!addressee) return NextResponse.json({ error: "Хэрэглэгч олдсонгүй" }, { status: 404 });
  if (await isBlocked(user.id, addresseeId)) return NextResponse.json({ error: "Хүсэлт илгээх боломжгүй" }, { status: 403 });

  // Check existing in either direction
  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: user.id, addresseeId },
        { requesterId: addresseeId, addresseeId: user.id },
      ],
    },
  });

  if (existing) {
    if (existing.status === "ACCEPTED") {
      return NextResponse.json({ error: "Та хоёр аль хэдийн найз" }, { status: 409 });
    }
    if (existing.status === "PENDING") {
      // If they already sent you one, auto-accept it
      if (existing.requesterId === addresseeId) {
        const accepted = await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: "ACCEPTED" },
        });
        for (const id of [user.id, addresseeId]) keepAlive(checkAchievements(id, { friendAdded: true }));
        createNotification({
          userId: addresseeId,
          type: "friend_accepted",
          title: "Шинэ найзтай боллоо!",
          body: `${user.displayName} чиний хүсэлтийг зөвшөөрлөө`,
          metadata: { friendshipId: accepted.id, userId: user.id, username: user.username },
        }).catch(() => {});
        return NextResponse.json({ friendship: accepted, autoAccepted: true });
      }
      return NextResponse.json({ error: "Хүсэлт илгээгдсэн байна" }, { status: 409 });
    }
    if (existing.status === "BLOCKED") {
      return NextResponse.json({ error: "Хүсэлт илгээх боломжгүй" }, { status: 403 });
    }
    // DECLINED — reuse the row for a new request from whoever asks this time,
    // so a pair never ends up with two rows
    {
      const updated = await prisma.friendship.update({
        where: { id: existing.id },
        data: { status: "PENDING", requesterId: user.id, addresseeId },
      });
      createNotification({
        userId: addresseeId,
        type: "friend_request",
        title: "Найзын хүсэлт",
        body: `${user.displayName} чамтай найз болъё гэж байна`,
        metadata: { friendshipId: updated.id, userId: user.id, username: user.username },
      }).catch(() => {});
      return NextResponse.json({ friendship: updated });
    }
  }

  const friendship = await prisma.friendship.create({
    data: { requesterId: user.id, addresseeId, status: "PENDING" },
  });

  createNotification({
    userId: addresseeId,
    type: "friend_request",
    title: "Найзын хүсэлт",
    body: `${user.displayName} чамтай найз болъё гэж байна`,
    metadata: { friendshipId: friendship.id, userId: user.id, username: user.username },
  }).catch(() => {});

  return NextResponse.json({ friendship }, { status: 201 });
}
