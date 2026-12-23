import { prisma } from "@/lib/db";
import { pushToUser } from "@/lib/realtime";
import { sendPushToUsers } from "@/lib/push";
import { sendNotificationEmail } from "@/lib/email";
import { keepAlive } from "@/lib/keep-alive";
import { notificationHref } from "@/lib/notification-links";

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
  opts: { email?: boolean } = {},
) {
  if (notifs.length === 0) return;

  const userIds = Array.from(new Set(notifs.map((n) => n.userId)));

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

  if (opts.email === false) return;

  // Email duplicates — only if user has verified email
  const users = await prisma.user.findMany({
    where: { id: { in: userIds }, emailVerified: true, email: { not: "" } },
    select: { id: true, email: true },
  });
  const emailByUserId = Object.fromEntries(users.map((u) => [u.id, u.email]));

  await Promise.all(
    notifs.map((n) => {
      const to = emailByUserId[n.userId];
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
}) {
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
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, any>;
  /** False when the caller sends its own email. */
  email?: boolean;
}) {
  const members = await prisma.lobbyMember.findMany({
    where: { lobbyId: params.lobbyId },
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
    })),
    { email: params.email }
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
