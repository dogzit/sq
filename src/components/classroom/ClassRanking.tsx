"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Skull } from "lucide-react";
import Boss from "@/components/boss/Boss";
import ContestRow from "@/components/contest/ContestRow";
import { SkeletonList } from "@/components/Skeleton";
import { useClasses, useLobbies } from "@/lib/swr";

const PLACE: Record<number, string> = { 1: "bg-neon-gold text-[#241800]", 2: "bg-neon-blue text-[#00202A]", 3: "bg-neon-pink text-[#22000E]" };

/** The classes of this week, by how many of their people did something. No names of people. */
export default function ClassRanking() {
  const { classes, isLoading, isError } = useClasses();
  const { lobbies } = useLobbies();
  const mine = new Set((lobbies as { id: string }[]).map((l) => l.id));

  if (isLoading) return <div className="mt-6"><SkeletonList count={4} /></div>;
  if (isError) return <p className="py-16 text-center text-muted-foreground">Уншиж чадсангүй. Дахин оролдоно уу.</p>;
  if (classes.length === 0) {
    return (
      <div className="mt-4 rounded-3xl bg-neon-gold px-5 pb-6 pt-4 text-center text-[#241800]">
        <Boss id="PING" className="mx-auto h-36 w-auto" />
        <p className="mt-2 font-display text-2xl font-extrabold leading-tight">Эхний анги хараахан алга</p>
        <p className="mx-auto mt-1.5 max-w-xs text-[15px] leading-snug">Багш нэг кодоор ангиа оруулдаг. Танай анги хамгийн түрүүнд гарч ирж магадгүй.</p>
        <Link href="/class" className="press mt-4 inline-flex min-h-12 items-center rounded-xl bg-[#241800] px-6 font-bold text-white">Багшид зориулсан хуудас</Link>
      </div>
    );
  }

  return (
    <>
      <ContestRow className="mt-4" />
      <p className="mt-4 text-[15px] leading-snug text-muted-foreground">Энэ долоо хоногт хамгийн олон хүн нь quest хийсэн анги тэргүүлнэ. Даваа гарагт шинээр эхэлнэ.</p>
      <ol className="mt-2">
        {classes.map((c, i) => {
          const place = i + 1;
          const share = c.members ? c.people / c.members : 0;
          return (
            <li key={c.id} aria-current={mine.has(c.id) ? "true" : undefined} className={`border-b border-border py-3.5 last:border-0 ${mine.has(c.id) ? "-mx-3 rounded-2xl border-0 bg-secondary px-3" : ""}`}>
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold tnum ${c.people > 0 && PLACE[place] ? PLACE[place] : "text-muted-foreground"}`}>{place}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-display text-lg font-bold leading-tight">{c.name}</span>
                    {c.beaten && <Skull size={17} className="flex-shrink-0 text-neon-pink" role="img" aria-label="Боссоо ялсан" />}
                  </span>
                  <span className="block truncate text-[13px] text-muted-foreground">{c.school}</span>
                </span>
                <span className="text-right leading-tight">
                  <span className="font-display text-xl font-extrabold tnum">{c.people}</span>
                  <span className="text-sm text-muted-foreground tnum"> / {c.members} хүн</span>
                  <span className="block text-[13px] text-muted-foreground tnum">{c.quests} quest</span>
                </span>
              </div>
              <div className="ml-13 mt-2 h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
                <motion.div className="h-full origin-left rounded-full bg-volt" initial={{ scaleX: 0 }} animate={{ scaleX: share }} transition={{ duration: 0.7, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }} />
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
