"use client";

import { useState } from "react";
import Link from "next/link";
import { Play, ScrollText } from "lucide-react";
import useSWR from "swr";
import MediaThumb from "@/components/MediaThumb";
import { splitLeadingEmoji } from "@/components/QuestCard";
import Sheet from "@/components/Sheet";
import { CERT_FROM } from "@/lib/certificate-rules";
import { fitWidth } from "@/lib/media-url";
import { fetchJson } from "@/lib/swr";

interface Season {
  season: number;
  xp: number;
  coins: number;
  level: number;
  streak: number;
  quests: number;
  endedAt: string;
}

interface PastQuest {
  id: string;
  season: number;
  title: string;
  teamName: string | null;
  caption: string | null;
  mediaType: "IMAGE" | "VIDEO";
  mediaUrl: string;
  extraMediaUrls: string[];
  xpAwarded: number;
  doneAt: string;
}

const SHOWN = 9;
const day = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()} оны ${d.getMonth() + 1}-р сарын ${d.getDate()}`;
};

/** What I had and did in the seasons before this one. Shows nothing to a player who joined in this season. */
export default function PastSeasons() {
  const { data } = useSWR<{ seasons: Season[]; quests: PastQuest[] }>("/api/seasons", (url: string) => fetchJson(url));
  const [all, setAll] = useState<number[]>([]);
  const [open, setOpen] = useState<PastQuest | null>(null);
  if (!data?.seasons.some((s) => s.xp > 0 || s.quests > 0)) return null;

  return (
    <>
      {data.seasons.map((s) => {
        const quests = data.quests.filter((q) => q.season === s.season);
        const list = all.includes(s.season) ? quests : quests.slice(0, SHOWN);
        return (
          <section key={s.season} className="mt-10">
            <h2 className="font-display text-xl font-bold">{s.season}-р улирал</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Дууссан. Энд үлдсэн бүхэн чинийх, зөвхөн чи харна.</p>
            <dl className="mt-3 grid grid-cols-4 gap-2 rounded-2xl bg-secondary px-2 py-4 text-center">
              {([["XP", s.xp], ["түвшин", s.level], ["quest", s.quests], ["coin", s.coins]] as const).map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-[13px] text-muted-foreground">{label}</dt>
                  <dd className="font-display text-lg font-bold tnum">{value.toLocaleString("en-US")}</dd>
                </div>
              ))}
            </dl>
            {quests.length >= CERT_FROM && (
              <Link href={`/certificate?season=${s.season}`} className="btn-game-outline mt-3 flex w-full items-center justify-center gap-2">
                <ScrollText size={19} aria-hidden="true" /> Нэртэй гэрчилгээ авах
              </Link>
            )}
            {list.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-1.5 overflow-hidden rounded-2xl">
                {list.map((q) => (
                  <li key={q.id}>
                    <button onClick={() => setOpen(q)} aria-label={q.title} className="press relative block aspect-square w-full overflow-hidden bg-secondary">
                      <MediaThumb url={q.mediaUrl} type={q.mediaType} px={240} />
                      {q.mediaType === "VIDEO" && <Play size={20} fill="#fff" className="absolute right-1.5 top-1.5 text-white drop-shadow" aria-hidden="true" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {quests.length > list.length && (
              <button onClick={() => setAll((prev) => [...prev, s.season])} className="btn-game-outline mt-3 w-full">Бүгдийг харах, {quests.length}</button>
            )}
          </section>
        );
      })}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? splitLeadingEmoji(open.title).rest || open.title : ""}>
        {open && (
          <>
            <p className="mb-3 text-sm text-muted-foreground">{day(open.doneAt)}{open.teamName && `, ${open.teamName}`}{open.xpAwarded > 0 && `, +${open.xpAwarded} XP`}</p>
            <div className="space-y-2.5">
              {[open.mediaUrl, ...open.extraMediaUrls].map((url) =>
                /\/video\/upload\//.test(url) ? (
                  <video key={url} src={url} controls playsInline className="w-full rounded-2xl bg-black" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={url} src={fitWidth(url)} alt="" className="w-full rounded-2xl" />
                ),
              )}
            </div>
            {open.caption && <p className="mt-3 leading-relaxed">{open.caption}</p>}
          </>
        )}
      </Sheet>
    </>
  );
}
