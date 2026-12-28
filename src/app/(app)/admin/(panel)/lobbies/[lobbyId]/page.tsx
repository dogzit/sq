"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Gift, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { HealthTag, KIND_WORDS, WeekColumns } from "@/components/admin/teams";
import { Empty, Row, Stats, type Stat } from "@/components/admin/ui";
import HpBar from "@/components/boss/HpBar";
import PillarIcon from "@/components/PillarIcon";
import { SkeletonList } from "@/components/Skeleton";
import UserAvatar from "@/components/UserAvatar";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { adminMutate } from "@/lib/admin/api";
import { bossOfWeek } from "@/lib/bosses";
import { CLASS_INFO } from "@/lib/character-class";
import { LEADER_NAMES } from "@/lib/classroom-rules";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { PILLARS, PILLAR_INFO, pillarOf } from "@/lib/pillars";
import { useAdminTeam } from "@/lib/swr";
import { HEALTH_WORDS } from "@/lib/team-health";
import type { TeamReport } from "@/lib/team-stats";
import { dayName, timeWords } from "@/lib/time-words";
import { formatTimeAgo } from "@/lib/utils";

const H2 = "font-display text-xl font-bold leading-tight";
const day = (at: string) => dayName(mongoliaDateKey(new Date(at)));

function numbers(team: TeamReport): Stat[] {
  const time = timeWords(team.minutes);
  const crowns = team.weeks.filter((w) => w.boss.hp === 0).length;
  return [
    { label: "гишүүн", value: team.members.length, extra: `${team.maxMembers} хүртэл багтана` },
    { label: "нь 7 хоногт quest хийсэн", value: team.doers, extra: team.members.length ? `${Math.round((team.doers / team.members.length) * 100)}%` : null },
    { label: "quest 7 хоногт", value: team.done, extra: `өмнөх 7 хоногт ${team.before}` },
    { label: "quest нийт", value: team.total, extra: team.total ? `${time.value} ${time.unit} утасгүй` : null },
    // An approval that came because the time ran out is no approval of a friend
    ...(team.total ? [{ label: "quest-ийг найз нь баталсан", value: `${Math.round((team.byFriends / team.total) * 100)}%`, extra: team.refused ? `${team.refused} зураг татгалзагдсан` : null }] : []),
    { label: "зураг санал хүлээж байна", value: team.waiting, extra: null },
    ...(team.kind === "CLASSROOM" ? [] : [{ label: "чат 7 хоногт", value: team.chats, extra: "тоо нь л, үг нь харагдахгүй" }]),
    { label: "удаа боссоо ялсан", value: crowns, extra: `сүүлийн ${team.weeks.length} долоо хоногт` },
  ];
}

export default function AdminTeamPage() {
  const { lobbyId } = useParams<{ lobbyId: string }>();
  const { requestDelete } = useAdmin();
  const { data: team, error, mutate } = useAdminTeam(lobbyId);

  if (error && !team) return <Empty>{error.message}. <Link href="/admin/lobbies" className="underline underline-offset-4">Бүх баг</Link></Empty>;
  if (!team) return <SkeletonList count={5} />;

  async function grantPass(id: string) {
    const res = await adminMutate("PUT", { type: "PARTY_PASS_30", id }).catch(() => null);
    if (!res?.ok) return void toast.error("Болсонгүй. Дахин оролдоно уу");
    toast.success("Багийн пасс 30 хоног нэмлээ");
    mutate();
  }

  const leaders = LEADER_NAMES[team.kind];
  const now = team.weeks[team.weeks.length - 1];
  const best = Math.max(1, ...team.members.map((m) => m.done));
  const most = Math.max(1, ...Object.values(team.pillars));
  const about = [
    ["Төрөл", team.kind === "CLASSROOM" ? `${KIND_WORDS.CLASSROOM}, ${team.school}` : KIND_WORDS[team.kind]],
    [leaders.OWNER, team.leader],
    ["Код", team.code],
    ["Үүссэн", day(team.createdAt)],
    ["Сүүлийн зураг", team.photoAt ? formatTimeAgo(new Date(team.photoAt)) : "алга"],
    ...(team.passUntil ? [["Пасс дуусах", day(team.passUntil)]] : []),
  ];

  return (
    <div className="space-y-10">
      <section>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2 className="min-w-0 break-words font-display text-[1.75rem] font-black leading-tight lg:text-4xl">{team.name}</h2>
          <HealthTag health={team.health} />
        </div>
        <p className="mt-1 max-w-[65ch] text-muted-foreground">{HEALTH_WORDS[team.health].rule}</p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {about.map(([name, value]) => <div key={name} className="flex gap-1.5"><dt className="text-muted-foreground">{name}:</dt><dd className="font-semibold">{value}</dd></div>)}
          {!team.checked && <div className="font-semibold text-neon-gold">Анги батлагдаагүй</div>}
        </dl>
      </section>

      <Stats items={numbers(team)} />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
        <div className="space-y-10">
          <section>
            <h2 className={H2}>Долоо хоног бүрийн quest</h2>
            <div className="mt-3"><WeekColumns weeks={team.weeks} /></div>
          </section>

          <section>
            <h2 className={H2}>{team.kind === "CLASSROOM" ? "Сурагч, багш" : "Гишүүд"}</h2>
            <ul className="mt-2">
              {team.members.map((m) => (
                <Row
                  key={m.id}
                  lead={<UserAvatar user={m} size={40} />}
                  title={<>{m.displayName}{m.role !== "MEMBER" && <span className="ml-2 text-sm font-medium text-volt">{leaders[m.role]}</span>}</>}
                  detail={`@${m.username}, ${CLASS_INFO[m.characterClass].emoji} ${CLASS_INFO[m.characterClass].mn}, ${day(m.joinedAt)}-аас хойш`}
                  meta={<><span>нийт {m.total} quest</span><span>{m.xp.toLocaleString()} XP</span><span>{m.votes} санал өгсөн</span>{m.streak > 0 && <span>{m.streak} өдөр дараалсан</span>}{m.resting && <span className="text-neon-blue">амралтын горимтой</span>}<span>{formatTimeAgo(new Date(m.seenAt))} орсон</span></>}
                >
                  <span className="w-16 text-right">
                    <span className="block font-display text-xl font-black leading-none tnum">{m.done}</span>
                    <span className="block text-xs text-muted-foreground">7 хоногт</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full bg-[var(--volt-ink)]" style={{ width: `${(m.done / best) * 100}%` }} /></span>
                  </span>
                </Row>
              ))}
            </ul>
            {team.members.length === 0 && <Empty>Гишүүн алга.</Empty>}
            {team.byLeavers > 0 && <p className="mt-3 text-sm text-muted-foreground">Өөр {team.byLeavers} quest-ийг багаас гарсан хүмүүс хийсэн.</p>}
          </section>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className={H2}>Энэ долоо хоногийн босс: {bossOfWeek(now.week).name}</h2>
            <HpBar hp={now.boss.hp} max={now.boss.max} className="mt-4" />
            <p className="mt-2 text-sm text-muted-foreground">{now.boss.hp === 0 ? "Баг боссоо ялсан." : `Ялахад батлагдсан quest-ийн ${now.boss.hp.toLocaleString()} XP дутуу. Даваа гарагт шинэ босс ирнэ.`}</p>
          </section>

          <section>
            <h2 className={H2}>Юу хийдэг вэ?</h2>
            <ul className="mt-4 space-y-3">
              {PILLARS.map((p) => (
                <li key={p} data-pillar={p} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3">
                  <span className="inline-flex items-center gap-2 text-[15px] font-semibold"><PillarIcon pillar={p} size={18} className="pillar-text" /> {PILLAR_INFO[p].mn}</span>
                  <span className="flex items-center gap-2.5">
                    <span className="h-4 rounded-r-[4px] bg-[var(--pillar-ink)]" style={{ width: `${(team.pillars[p] / most) * 82}%`, minWidth: team.pillars[p] ? 4 : 0 }} />
                    <span className="font-display text-[15px] font-bold tnum">{team.pillars[p]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={H2}>Сүүлийн quest-үүд</h2>
            <ul className="mt-2">
              {team.quests.map((q) => (
                <Row
                  key={q.id}
                  lead={<span data-pillar={pillarOf(q)} className="pillar-solid flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"><PillarIcon pillar={pillarOf(q)} size={19} /></span>}
                  title={q.title}
                  detail={`${day(q.createdAt)}${q.waiting ? `, ${q.waiting} зураг хүлээж байна` : ""}`}
                >
                  <span className="text-sm text-muted-foreground tnum"><b className="font-display text-base text-foreground">{q.done}</b> хүн</span>
                </Row>
              ))}
            </ul>
            {team.quests.length === 0 && <Empty>Quest алга.</Empty>}
          </section>
        </div>
      </div>

      <section>
        <h2 className={H2}>Өөрчлөх</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {team.kind === "TEAM" && <button onClick={() => grantPass(team.id)} className="btn-game-outline inline-flex items-center gap-2"><Gift size={18} aria-hidden="true" /> Пасс 30 хоног бэлэглэх</button>}
          <button onClick={() => requestDelete({ type: "lobby", id: team.id, name: team.name, then: "/admin/lobbies" })} className="btn-game-outline inline-flex items-center gap-2 !text-neon-red"><Trash2 size={18} aria-hidden="true" /> Баг устгах</button>
        </div>
      </section>
    </div>
  );
}
