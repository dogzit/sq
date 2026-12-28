"use client";

import { useState } from "react";
import ClassRequests from "@/components/admin/ClassRequests";
import { HealthBar, TeamRows } from "@/components/admin/teams";
import { Empty, Stats } from "@/components/admin/ui";
import { SkeletonList } from "@/components/Skeleton";
import { fieldInput } from "@/lib/admin/styles";
import { useAdminTeams } from "@/lib/swr";
import { HEALTH_WORDS, type Health } from "@/lib/team-health";

/** Rows at a time, so a long list stays quick */
const STEP = 40;
/** Fewer teams than this are found with the eyes */
const SEARCH_FROM = 8;

export default function AdminLobbiesPage() {
  const { data, error, mutate } = useAdminTeams();
  const [health, setHealth] = useState<Health | null>(null);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(STEP);

  if (error && !data) return <Empty>{error.message} <button onClick={() => mutate()} className="underline underline-offset-4">Дахин оролдох</button></Empty>;
  if (!data) return <SkeletonList count={5} />;

  const open = data.teams.filter((t) => t.health !== "CLOSED");
  const total = (key: "done" | "before") => open.reduce((sum, t) => sum + t[key], 0);
  const words = query.trim().toLowerCase();
  const found = data.teams.filter((t) => (health ? t.health === health : true) && (!words || `${t.name} ${t.school ?? ""} ${t.leader}`.toLowerCase().includes(words)));

  return (
    <>
      <ClassRequests />
      <Stats
        items={[
          { label: "баг", value: open.length, extra: data.fresh ? `+${data.fresh} энэ 7 хоногт` : null },
          { label: "хүн багтай", value: data.inTeams, extra: `${data.without.toLocaleString()} хүн баггүй` },
          { label: "баг 7 хоногт quest хийсэн", value: open.filter((t) => t.doers > 0).length, extra: null },
          { label: "quest 7 хоногт, багуудад", value: total("done"), extra: `өмнөх 7 хоногт ${total("before").toLocaleString()}` },
        ]}
      />
      {data.teams.length === 0 ? (
        <Empty>Одоогоор баг алга. Хэн нэгэн баг үүсгэмэгц хүний тоо, идэвх нь энд гарна.</Empty>
      ) : (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold leading-tight">Багууд хэр байна?</h2>
          <div className="mt-4"><HealthBar teams={data.teams} picked={health} onPick={setHealth} /></div>
          <p className="mt-3 max-w-[70ch] text-sm text-muted-foreground">
            {health ? HEALTH_WORDS[health].rule : "Сүүлийн 7 хоногт гишүүдийн хэд нь quest хийснээр ялгасан. Аль нэгийг нь дарвал зөвхөн тэр багууд гарна."}
          </p>
          {data.teams.length >= SEARCH_FROM && (
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Багийн нэр, сургууль, ахлагчаар хайх" aria-label="Баг хайх" className={`${fieldInput} mt-4 lg:max-w-md`} />
          )}
          {found.length === 0 ? <Empty>Ийм баг алга.</Empty> : <TeamRows teams={found.slice(0, shown)} />}
          {found.length > shown && <button onClick={() => setShown(shown + STEP)} className="btn-game-outline mt-4 w-full lg:w-auto">Цааш үзэх ({(found.length - shown).toLocaleString()})</button>}
        </section>
      )}
    </>
  );
}
