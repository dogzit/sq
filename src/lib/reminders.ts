import { getBoss } from "@/lib/boss";
import { prisma } from "@/lib/db";
import { needOf } from "@/lib/legal";
import { mongoliaDateKey, mongoliaStartOfDay, mongoliaWeekKey, previousDateKey } from "@/lib/mongolia-time";
import { sendPushToUsers } from "@/lib/push";
import { PUBLIC } from "@/lib/quests";
import { rateLimit } from "@/lib/rate-limit";
import { isFreeDay } from "@/lib/school-days";
import { isActive } from "@/lib/plus";

// Two reminders a day at most: one quest in the morning, and in the evening a streak that ends tonight.
// They go to the phone only. The list of notifications inside the app stays for things that happened.

const HOUR = 60 * 60 * 1000;
/** Whoever stayed away longer has decided. We do not run after them. */
const LISTEN_DAYS = 14;
/** Teams looked up at the same time */
const WORKERS = 8;
const MILESTONES = [7, 14, 21, 28];

/** A phone that was off all day must not show the reminder of yesterday. */
const REMINDER = { type: "reminder", tag: "reminder", ttlSeconds: 3 * 60 * 60 };

async function listeners(now: Date) {
  const rows = await prisma.user.findMany({
    where: {
      reminders: true,
      suspendedAt: null,
      lastActiveAt: { gte: new Date(now.getTime() - LISTEN_DAYS * 24 * HOUR) },
      pushSubscriptions: { some: {} },
    },
    select: {
      id: true,
      streak: true,
      lastStreakDate: true,
      lastActiveAt: true,
      isSafeMode: true,
      safeModeExpires: true,
      createdAt: true,
      isAdmin: true,
      birthDate: true,
      termsVersion: true,
      suspendedAt: true,
      guardianConsent: { select: { status: true, createdAt: true } },
      // The team they joined last is the one they play with now
      lobbyMembers: { where: { lobby: { isActive: true } }, orderBy: { joinedAt: "desc" }, take: 1, select: { lobbyId: true } },
    },
  });
  const awake = (u: (typeof rows)[number]) => !(u.isSafeMode && isActive(u.safeModeExpires, now));
  return rows.filter((u) => !needOf(u, now) && awake(u)).map((u) => ({ ...u, lobbyId: u.lobbyMembers[0]?.lobbyId ?? null }));
}
type Listener = Awaited<ReturnType<typeof listeners>>[number];

/** They were here a moment ago and have seen it. */
const justHere = (u: Listener, now: Date) => now.getTime() - u.lastActiveAt.getTime() < 3 * HOUR;

/** People of one team get the same words, so they are one message. */
function byTeam(users: Listener[]): [string | null, string[]][] {
  const teams = new Map<string | null, string[]>();
  for (const u of users) teams.set(u.lobbyId, [...(teams.get(u.lobbyId) ?? []), u.id]);
  return [...teams];
}

async function eachOf<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = items.values();
  const worker = async () => {
    for (const item of queue) {
      // One team that fails must not take the reminder from the others
      await work(item).catch((e) => console.error("[reminders]", e instanceof Error ? e.message : e));
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
}

/** The job can be started twice in the same hour. */
const claim = async (slot: string, now: Date) =>
  (await rateLimit(`reminder:${slot}:${mongoliaDateKey(now)}`, { maxRequests: 1, windowMs: 20 * HOUR })).success;

/**
 * One quest of today. Comes at seven with the new quests on a school day, and at ten when people may
 * sleep in. Both jobs call this, and the wrong one does nothing.
 */
export async function remindMorning(now = new Date()): Promise<number> {
  const early = new Date(now.getTime() + 8 * HOUR).getUTCHours() < 9;
  if (early === isFreeDay(now) || !(await claim("morning", now))) return 0;

  const users = (await listeners(now)).filter((u) => !justHere(u, now));
  if (users.length === 0) return 0;
  const lobbyIds = [...new Set(users.flatMap((u) => u.lobbyId ?? []))];
  const quests = await prisma.quest.findMany({
    where: {
      status: "ACTIVE",
      questType: "DAILY",
      createdAt: { gte: mongoliaStartOfDay(now) },
      OR: [{ lobbyId: { in: lobbyIds }, forUserId: null, pairId: null }, PUBLIC],
    },
    // The quickest one: it is the easiest to say yes to
    orderBy: { minutes: "asc" },
    select: { id: true, title: true, minutes: true, xpReward: true, lobbyId: true },
  });
  const monday = mongoliaDateKey(now) === mongoliaWeekKey(now);

  let sent = 0;
  await eachOf(byTeam(users), async ([lobbyId, ids]) => {
    const quest = quests.find((q) => q.lobbyId === lobbyId) ?? quests.find((q) => q.lobbyId === null);
    if (!quest) return;
    const battle = lobbyId ? await getBoss(lobbyId, "", now) : null;
    const boss = !battle || battle.defeated ? "" : monday && battle.hits === 0 ? ` Шинэ босс ирлээ: ${battle.boss.name}.` : ` ${battle.boss.name} боссод ${battle.hp} амь үлдлээ.`;
    await sendPushToUsers(ids, {
      ...REMINDER,
      title: quest.title,
      body: `${battle ? battle.lobby.name : "Өнөөдрийн quest"} · ${quest.minutes} минут · ${quest.xpReward} XP.${boss}`,
      url: `/quests/${quest.id}`,
    });
    sent += ids.length;
  });
  return sent;
}

/** A streak that ends at midnight. On Sunday also a boss that is nearly down. */
export async function remindEvening(now = new Date()): Promise<number> {
  if (!(await claim("evening", now))) return 0;
  const today = mongoliaDateKey(now);
  const users = await listeners(now);
  const atRisk = (u: Listener) => u.streak >= 2 && !!u.lastStreakDate && mongoliaDateKey(u.lastStreakDate) === previousDateKey(today);

  const streaks = new Map<number, string[]>();
  for (const u of users.filter(atRisk)) streaks.set(u.streak, [...(streaks.get(u.streak) ?? []), u.id]);
  let sent = 0;
  await eachOf([...streaks], async ([days, ids]) => {
    const next = days + 1;
    await sendPushToUsers(ids, {
      ...REMINDER,
      title: MILESTONES.includes(next) ? `🎁 Өнөөдөр ${next} дахь өдөр` : `🔥 ${days} хоног чинь өнөө шөнө тасарна`,
      body: MILESTONES.includes(next) ? "Нэмэлт бэлэгтэй өдөр. Шөнө дундаас өмнө ороод аваарай." : "Ороод өдрийн бэлгээ авахад л үргэлжилнэ.",
      url: "/dashboard",
    });
    sent += ids.length;
  });

  if (new Date(`${today}T00:00:00Z`).getUTCDay() !== 0) return sent;
  await eachOf(byTeam(users.filter((u) => u.lobbyId && !atRisk(u) && !justHere(u, now))), async ([lobbyId, ids]) => {
    const battle = await getBoss(lobbyId!, "", now);
    if (!battle || battle.defeated || battle.hp > battle.maxHp * 0.4) return;
    await sendPushToUsers(ids, {
      ...REMINDER,
      title: `${battle.boss.name} бараг уналаа`,
      body: `${battle.lobby.name}: шөнө дунд хүртэл ${battle.hp} амь үлдлээ.`,
      url: `/lobbies/${lobbyId}`,
    });
    sent += ids.length;
  });
  return sent;
}
