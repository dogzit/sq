import { strength } from "@/lib/boss";
import { prisma } from "@/lib/db";
import { weeksToShow } from "@/lib/impact";
import { mongoliaWeekKey, weekBounds } from "@/lib/mongolia-time";
import { isPillar, PILLARS, type Pillar } from "@/lib/pillars";
import { isCamping } from "@/lib/safe-mode";
import { liveStreak } from "@/lib/streak";
import { HEALTH_DAYS, healthOf } from "@/lib/team-health";

// What an admin sees of the teams: who is in them, how much they do and when they came by.
// Of a chat only the number of messages. Its words belong to the team, see "Багийн чат" in legal-text.ts.

const DAY_MS = 86_400_000;
/** Weeks on the charts, the one that runs now included */
const WEEKS = 8;
/** Newest quests on the page of one team */
const LAST_QUESTS = 10;

const spans = (now: Date) => ({
  weeks: weeksToShow(null, now).slice(-WEEKS),
  /** Monday of this week, when its boss came */
  monday: weekBounds(mongoliaWeekKey(now)).start,
  since: new Date(now.getTime() - HEALTH_DAYS * DAY_MS),
  before: new Date(now.getTime() - 2 * HEALTH_DAYS * DAY_MS),
});

/** The quests of a team that were done, waiting and so on. Counted by the database, because there are many photos. */
interface Did {
  id: string;
  /** Approved in the last days, in as many days before them, and ever */
  done: number;
  before: number;
  total: number;
  /** Photos that still wait for a vote */
  waiting: number;
  /** Members who did something in the last days */
  doers: number;
  /** XP that hit the boss of this week */
  damage: number;
}
const NOTHING = { done: 0, before: 0, total: 0, waiting: 0, doers: 0, damage: 0 };

/** Every team with the numbers that say how it is doing, the busiest first and the closed ones last. */
export async function listTeams(now = new Date()) {
  const { weeks, monday, since, before } = spans(now);
  const [lobbies, did, weekly, inTeams, without] = await Promise.all([
    prisma.lobby.findMany({
      select: {
        id: true,
        name: true,
        kind: true,
        school: true,
        approvedAt: true,
        isActive: true,
        maxMembers: true,
        createdAt: true,
        owner: { select: { displayName: true } },
        members: { select: { joinedAt: true, user: { select: { lastActiveAt: true } } } },
      },
    }),
    prisma.$queryRaw<Did[]>`
      SELECT q."lobbyId" AS "id",
        count(*) FILTER (WHERE s."vetoStatus" = 'APPROVED' AND s."createdAt" >= ${since})::int AS "done",
        count(*) FILTER (WHERE s."vetoStatus" = 'APPROVED' AND s."createdAt" >= ${before} AND s."createdAt" < ${since})::int AS "before",
        count(*) FILTER (WHERE s."vetoStatus" = 'APPROVED')::int AS "total",
        count(*) FILTER (WHERE s."vetoStatus" = 'PENDING')::int AS "waiting",
        count(DISTINCT m."userId") FILTER (WHERE s."vetoStatus" <> 'REJECTED' AND s."createdAt" >= ${since})::int AS "doers",
        coalesce(sum(q."xpReward") FILTER (WHERE s."vetoStatus" = 'APPROVED' AND s."createdAt" >= ${monday}), 0)::int AS "damage"
      FROM "QuestSubmission" s
      JOIN "Quest" q ON q."id" = s."questId"
      LEFT JOIN "LobbyMember" m ON m."lobbyId" = q."lobbyId" AND m."userId" = s."userId"
      WHERE q."lobbyId" IS NOT NULL
      GROUP BY q."lobbyId"`,
    // A week of the game begins on Monday in Mongolia, eight hours before it does in the database
    prisma.$queryRaw<{ id: string; week: string; quests: number }[]>`
      SELECT q."lobbyId" AS "id", to_char(date_trunc('week', s."createdAt" + interval '8 hours'), 'YYYY-MM-DD') AS "week", count(*)::int AS "quests"
      FROM "QuestSubmission" s
      JOIN "Quest" q ON q."id" = s."questId"
      WHERE q."lobbyId" IS NOT NULL AND s."vetoStatus" = 'APPROVED' AND s."createdAt" >= ${weekBounds(weeks[0]).start}
      GROUP BY 1, 2`,
    prisma.user.count({ where: { lobbyMembers: { some: { lobby: { isActive: true } } } } }),
    prisma.user.count({ where: { emailVerified: true, suspendedAt: null, lobbyMembers: { none: { lobby: { isActive: true } } } } }),
  ]);
  const didBy = new Map(did.map(({ id, ...d }) => [id, d]));
  const questsBy = new Map(weekly.map((w) => [`${w.id} ${w.week}`, w.quests]));

  const teams = lobbies.map(({ isActive, approvedAt, createdAt, owner, members, ...lobby }) => {
    const { damage, ...numbers } = didBy.get(lobby.id) ?? NOTHING;
    const max = strength({ kind: lobby.kind, members }, monday);
    return {
      ...lobby,
      ...numbers,
      leader: owner.displayName,
      /** Only a class has to be checked */
      checked: lobby.kind !== "CLASSROOM" || !!approvedAt,
      createdAt: createdAt.toISOString(),
      members: members.length,
      weeks: weeks.map((week) => questsBy.get(`${lobby.id} ${week}`) ?? 0),
      boss: { hp: Math.max(0, max - damage), max },
      /** When the last of them opened the app */
      seenAt: members.length ? Math.max(...members.map((m) => m.user.lastActiveAt.getTime())) : null,
      health: healthOf({ isActive, createdAt, members: members.length, doers: numbers.doers }, now),
    };
  });
  teams.sort((a, b) => Number(a.health === "CLOSED") - Number(b.health === "CLOSED") || b.done - a.done || b.doers - a.doers || b.createdAt.localeCompare(a.createdAt));
  return {
    weeks,
    /** People in at least one open team, and people who signed up and are in none */
    inTeams,
    without,
    /** Open teams that began in the last days */
    fresh: lobbies.filter((l) => l.isActive && l.createdAt >= since).length,
    teams,
  };
}
export type TeamList = Awaited<ReturnType<typeof listTeams>>;
export type TeamLine = TeamList["teams"][number];

/** One team in full: its weeks, its members one by one, what kind of things they do and their newest quests. Null when there is no such team. */
export async function readTeam(id: string, now = new Date()) {
  const { weeks, since, before } = spans(now);
  const [lobby, sent, votes, chats, quests] = await Promise.all([
    prisma.lobby.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        code: true,
        kind: true,
        school: true,
        approvedAt: true,
        isActive: true,
        maxMembers: true,
        createdAt: true,
        passUntil: true,
        owner: { select: { displayName: true } },
        members: {
          select: {
            userId: true,
            role: true,
            characterClass: true,
            xpInLobby: true,
            joinedAt: true,
            user: { select: { username: true, displayName: true, streak: true, lastStreakDate: true, lastActiveAt: true, isSafeMode: true, safeModeExpires: true } },
          },
        },
      },
    }),
    prisma.questSubmission.findMany({
      where: { quest: { lobbyId: id } },
      select: { userId: true, vetoStatus: true, approveCount: true, createdAt: true, quest: { select: { pillar: true, minutes: true, xpReward: true } } },
    }),
    prisma.vetoVote.groupBy({ by: ["voterId"], where: { submission: { quest: { lobbyId: id } } }, _count: { _all: true } }),
    prisma.lobbyMessage.count({ where: { lobbyId: id, createdAt: { gte: since } } }),
    prisma.quest.findMany({
      where: { lobbyId: id },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: LAST_QUESTS,
      select: { id: true, title: true, pillar: true, createdAt: true, submissions: { select: { vetoStatus: true } } },
    }),
  ]);
  if (!lobby) return null;

  const { isActive, approvedAt, createdAt, passUntil, owner, members, ...rest } = lobby;
  const approved = sent.filter((s) => s.vetoStatus === "APPROVED");
  const recent = (rows: typeof sent) => rows.filter((s) => s.createdAt >= since);
  const here = new Set(members.map((m) => m.userId));
  const doers = new Set(recent(sent).filter((s) => s.vetoStatus !== "REJECTED" && here.has(s.userId)).map((s) => s.userId)).size;
  const votesBy = new Map(votes.map((v) => [v.voterId, v._count._all]));
  const pillars = Object.fromEntries(PILLARS.map((p) => [p, 0])) as Record<Pillar, number>;
  for (const { quest } of approved) if (isPillar(quest.pillar)) pillars[quest.pillar]++;

  return {
    ...rest,
    leader: owner.displayName,
    checked: lobby.kind !== "CLASSROOM" || !!approvedAt,
    createdAt: createdAt.toISOString(),
    passUntil: passUntil?.toISOString() ?? null,
    health: healthOf({ isActive, createdAt, members: members.length, doers }, now),
    /** When the newest photo came, whatever became of it */
    photoAt: sent.length ? Math.max(...sent.map((s) => s.createdAt.getTime())) : null,
    doers,
    done: recent(approved).length,
    before: approved.filter((s) => s.createdAt >= before && s.createdAt < since).length,
    total: approved.length,
    /** Planned minutes of those quests added up. An estimate, like the hours on the impact page. */
    minutes: approved.reduce((sum, s) => sum + s.quest.minutes, 0),
    /** Approved because somebody of the team looked, not because the time ran out */
    byFriends: approved.filter((s) => s.approveCount > 0).length,
    refused: sent.filter((s) => s.vetoStatus === "REJECTED").length,
    waiting: sent.filter((s) => s.vetoStatus === "PENDING").length,
    /** Done by people who are not in the team any more */
    byLeavers: approved.filter((s) => !here.has(s.userId)).length,
    chats,
    pillars,
    weeks: weeks.map((week) => {
      const { start, end } = weekBounds(week);
      const hits = approved.filter((s) => s.createdAt >= start && s.createdAt < end);
      const max = strength({ kind: lobby.kind, members }, start);
      return { week, quests: hits.length, boss: { hp: Math.max(0, max - hits.reduce((sum, s) => sum + s.quest.xpReward, 0)), max } };
    }),
    members: members
      .map(({ userId, user, xpInLobby, joinedAt, ...m }) => {
        const mine = approved.filter((s) => s.userId === userId);
        return {
          ...m,
          id: userId,
          username: user.username,
          displayName: user.displayName,
          xp: xpInLobby,
          joinedAt: joinedAt.toISOString(),
          streak: liveStreak(user, now),
          resting: isCamping(user),
          seenAt: user.lastActiveAt.getTime(),
          done: recent(mine).length,
          total: mine.length,
          votes: votesBy.get(userId) ?? 0,
        };
      })
      .sort((a, b) => b.done - a.done || b.total - a.total || b.seenAt - a.seenAt),
    quests: quests.map(({ submissions, createdAt: madeAt, ...q }) => ({
      ...q,
      createdAt: madeAt.toISOString(),
      done: submissions.filter((s) => s.vetoStatus === "APPROVED").length,
      waiting: submissions.filter((s) => s.vetoStatus === "PENDING").length,
    })),
  };
}
export type TeamReport = NonNullable<Awaited<ReturnType<typeof readTeam>>>;
