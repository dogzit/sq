import { prisma } from "@/lib/db";
import { pushToUser } from "@/lib/realtime";
import { sendPushToUsers } from "@/lib/push";
import { sendNotificationEmail } from "@/lib/email";
import { keepAlive } from "@/lib/keep-alive";
import { isBlockedBy } from "@/lib/blocks";
import { noticeAddresses } from "@/lib/mail-budget";
import { notificationHref } from "@/lib/notification-links";

/**
 * Only these also go out by email: someone is waiting for an answer, or money or access changed.
 * Votes, chat, comments and medals stay in the app and in web push, or the mailbox limit is gone by noon.
 */
const EMAIL_TYPES = new Set(["friend_request", "lobby_invite", "payment", "guardian_granted"]);

interface NotifPayload {
  id: string;
  type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

function emitNew(userIds: string[], notif: NotifPayload) {
  for (const uid of userIds) {
    pushToUser(uid, "notification:new", notif);
  }
}

/**
 * Fan-out the just-created notification(s) to: realtime WS, web push, email.
 * Failures in any channel are swallowed — DB notification is the source of truth.
 */
async function fanout(
  notifs: { userId: string; type: string; title: string; body: string; metadata: unknown }[],
) {
  if (notifs.length === 0) return;

  // Web push (in parallel for all subs)
  await Promise.all(
    notifs.map((n) =>
      sendPushToUsers([n.userId], {
        title: n.title,
        body: n.body,
        type: n.type,
        url: notificationHref(n.type, n.metadata as Record<string, unknown> | null) ?? "/notifications",
        metadata: (n.metadata ?? undefined) as Record<string, unknown> | undefined,
      }).catch(() => {})
    )
  );

  const byEmail = notifs.filter((n) => EMAIL_TYPES.has(n.type));
  if (byEmail.length === 0) return;
  const addresses = await noticeAddresses(Array.from(new Set(byEmail.map((n) => n.userId))));

  await Promise.all(
    byEmail.map((n) => {
      const to = addresses.get(n.userId);
      if (!to) return Promise.resolve();
      return sendNotificationEmail({
        to,
        title: n.title,
        body: n.body,
        url: notificationHref(n.type, n.metadata as Record<string, unknown> | null) ?? "/notifications",
      }).catch((err) => console.error("[email] notif failed", err));
    })
  );
}

async function createNotificationNow(params: {
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, any>;
  /** Who caused it. Nothing is sent when the receiver has blocked this person. */
  fromUserId?: string;
}) {
  if (params.fromUserId && (await isBlockedBy(params.userId, params.fromUserId))) return null;
  const created = await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      metadata: params.metadata || undefined,
    },
  });
  emitNew([params.userId], {
    id: created.id,
    type: created.type,
    title: created.title,
    body: created.body,
    metadata: (created.metadata ?? null) as Record<string, unknown> | null,
    createdAt: created.createdAt,
  });
  // Don't block the caller on push/email
  keepAlive(fanout([
    {
      userId: created.userId,
      type: created.type,
      title: created.title,
      body: created.body,
      metadata: created.metadata,
    },
  ]));
  return created;
}

/** Notify all lobby members except the excluded user */
async function notifyLobbyMembersNow(params: {
  lobbyId: string;
  excludeUserId?: string;
  /** Only these members, when the whole group would be too many */
  only?: string[];
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, any>;
}) {
  const members = await prisma.lobbyMember.findMany({
    where: { lobbyId: params.lobbyId, ...(params.only && { userId: { in: params.only } }) },
    select: { userId: true },
  });

  const recipients = members
    .map((m) => m.userId)
    .filter((id) => id !== params.excludeUserId);

  if (recipients.length === 0) return;

  // createMany is fast but doesn't return rows. Fall back to per-user create so we get IDs for the push.
  const created = await prisma.$transaction(
    recipients.map((userId) =>
      prisma.notification.create({
        data: {
          userId,
          type: params.type,
          title: params.title,
          body: params.body,
          metadata: params.metadata || undefined,
        },
      })
    )
  );

  for (const n of created) {
    pushToUser(n.userId, "notification:new", {
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      metadata: (n.metadata ?? null) as Record<string, unknown> | null,
      createdAt: n.createdAt,
    });
  }
  keepAlive(fanout(
    created.map((n) => ({
      userId: n.userId,
      type: n.type,
      title: n.title,
      body: n.body,
      metadata: n.metadata,
    }))
  ));
}

/** Notify all admin users */
async function notifyAdminsNow(params: {
  excludeUserId?: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, any>;
}) {
  const admins = await prisma.user.findMany({
    where: { isAdmin: true },
    select: { id: true },
  });

  const recipients = admins
    .map((a) => a.id)
    .filter((id) => id !== params.excludeUserId);

  if (recipients.length === 0) return;

  const created = await prisma.$transaction(
    recipients.map((userId) =>
      prisma.notification.create({
        data: {
          userId,
          type: params.type,
          title: params.title,
          body: params.body,
          metadata: params.metadata || undefined,
        },
      })
    )
  );

  for (const n of created) {
    pushToUser(n.userId, "notification:new", {
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      metadata: (n.metadata ?? null) as Record<string, unknown> | null,
      createdAt: n.createdAt,
    });
  }
  keepAlive(fanout(
    created.map((n) => ({
      userId: n.userId,
      type: n.type,
      title: n.title,
      body: n.body,
      metadata: n.metadata,
    }))
  ));
}

type NotifyParams<F extends (params: never) => unknown> = Parameters<F>[0];

// Callers may skip `await`: each call keeps the serverless function running until it is done.
function background<T>(work: Promise<T>): Promise<T> {
  keepAlive(work);
  return work;
}

export function createNotification(params: NotifyParams<typeof createNotificationNow>) {
  return background(createNotificationNow(params));
}

/** Notify all lobby members except the excluded user */
export function notifyLobbyMembers(params: NotifyParams<typeof notifyLobbyMembersNow>) {
  return background(notifyLobbyMembersNow(params));
}

/** Notify all admin users */
export function notifyAdmins(params: NotifyParams<typeof notifyAdminsNow>) {
  return background(notifyAdminsNow(params));
}
