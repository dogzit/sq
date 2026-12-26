import type { Prisma } from "@/generated/prisma/client";
import { CERT_CODE, CERT_FROM, type CertificateFacts, type CertificateInfo, type CertificateSeason } from "@/lib/certificate-rules";
import { prisma } from "@/lib/db";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { isPillar } from "@/lib/pillars";
import { generateLobbyCode } from "@/lib/utils";

interface Done {
  at: Date;
  minutes: number;
  pillar: string | null;
  approvals: number;
}

/** What a list of approved quests adds up to. The list must not be empty. */
export function factsOf(done: Done[]): CertificateFacts {
  const pillars: CertificateFacts["pillars"] = {};
  for (const { pillar, minutes } of done) {
    if (!isPillar(pillar)) continue;
    const [q, m] = pillars[pillar] ?? [0, 0];
    pillars[pillar] = [q + 1, m + minutes];
  }
  const times = done.map((d) => d.at.getTime());
  return {
    quests: done.length,
    minutes: done.reduce((sum, d) => sum + d.minutes, 0),
    days: new Set(done.map((d) => mongoliaDateKey(d.at))).size,
    approvals: done.reduce((sum, d) => sum + d.approvals, 0),
    pillars,
    // A quest without a direction comes from the time before quests had a planned length
    rough: done.some((d) => !isPillar(d.pillar)),
    firstAt: new Date(Math.min(...times)).toISOString(),
    lastAt: new Date(Math.max(...times)).toISOString(),
  };
}

type Row = Prisma.CertificateGetPayload<object>;
const infoOf = ({ code, season, name, quests, minutes, days, approvals, pillars, rough, firstAt, lastAt, createdAt }: Row): CertificateInfo => ({
  code, season, name, quests, minutes, days, approvals, rough,
  pillars: pillars as CertificateFacts["pillars"],
  firstAt: firstAt.toISOString(),
  lastAt: lastAt.toISOString(),
  createdAt: createdAt.toISOString(),
});

const NUMBERS = ["quests", "minutes", "days", "approvals", "firstAt", "lastAt"] as const;
const same = (a: CertificateFacts, b: CertificateFacts) => NUMBERS.every((key) => a[key] === b[key]);

/** Every season of this person that is worth a paper, the newest first, which season runs now, how many quests that one still needs, and the name on the newest paper. */
export async function certificateSeasons(userId: string): Promise<{ seasons: CertificateSeason[]; running: number; missing: number; name: string | null }> {
  const [past, now, last, made] = await Promise.all([
    prisma.pastQuest.findMany({ where: { userId, status: "APPROVED" }, select: { season: true, doneAt: true, minutes: true, pillar: true, approveCount: true } }),
    prisma.questSubmission.findMany({ where: { userId, vetoStatus: "APPROVED" }, select: { createdAt: true, approveCount: true, quest: { select: { minutes: true, pillar: true } } } }),
    prisma.seasonResult.aggregate({ _max: { season: true } }),
    prisma.certificate.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
  ]);
  const running = (last._max.season ?? 0) + 1;
  const bySeason = new Map<number, Done[]>([[running, now.map((s) => ({ at: s.createdAt, minutes: s.quest.minutes, pillar: s.quest.pillar, approvals: s.approveCount }))]]);
  for (const p of past) bySeason.set(p.season, [...(bySeason.get(p.season) ?? []), { at: p.doneAt, minutes: p.minutes, pillar: p.pillar, approvals: p.approveCount }]);

  const seasons = [...bySeason]
    .filter(([, done]) => done.length >= CERT_FROM)
    .sort(([a], [b]) => b - a)
    .map(([season, done]) => {
      const facts = factsOf(done);
      const newest = made.find((c) => c.season === season);
      return { season, running: season === running, facts, made: newest && same(infoOf(newest), facts) ? infoOf(newest) : null };
    });
  return { seasons, running, missing: Math.max(0, CERT_FROM - now.length), name: made[0]?.name ?? null };
}

/** Freeze the numbers of a season under a new code. The same name and numbers give the same paper again. Null when there is too little to say. */
export async function makeCertificate(userId: string, season: number, name: string): Promise<CertificateInfo | null> {
  const found = (await certificateSeasons(userId)).seasons.find((s) => s.season === season);
  if (!found) return null;
  if (found.made?.name === name) return found.made;
  // 50 random bits: nobody meets another one by trying
  const code = (generateLobbyCode() + generateLobbyCode()).slice(0, 10);
  return infoOf(await prisma.certificate.create({ data: { ...found.facts, pillars: found.facts.pillars as Prisma.InputJsonObject, code, userId, season, name } }));
}

/** For the page behind the QR code. Everybody who has the paper may see it, so it says nothing that the paper does not say. */
export async function findCertificate(code: string): Promise<CertificateInfo | null> {
  const upper = code.toUpperCase();
  const row = CERT_CODE.test(upper) ? await prisma.certificate.findUnique({ where: { code: upper } }) : null;
  return row && infoOf(row);
}
