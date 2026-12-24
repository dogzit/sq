"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { usePair, type PairView } from "@/lib/swr";
import type { PetKind } from "@/lib/pair-content";
import PairAvatars from "./PairAvatars";
import PetArt from "./PetArt";

function news({ milestone, date, today, pet, partner, liked, canStart }: PairView): string {
  if (milestone) return `Өнөөдөр яг ${milestone}!`;
  if (date?.theirs === "PENDING") return `${partner.displayName} болзооны зургаа илгээсэн`;
  if (today.theyAnswered && !today.mine) return `${partner.displayName} асуултад хариулсан`;
  if (!today.mine) return today.question;
  if (!date && liked.length > 0 && canStart) return "Санаа чинь нийлсэн. Товлох уу?";
  return pet.fed.partner ? "Өнөөдөр хоёулаа ирсэн" : `${partner.displayName}-г хүлээж байна`;
}

/** The way from the first page to the pair: only for people who have one, or who were asked. */
export default function PairCard() {
  const { pair, single } = usePair();
  const ask = single?.asks[0];
  if (ask) {
    return (
      <Link href="/pair" className="press flex items-center gap-3.5 rounded-[1.25rem] bg-neon-pink p-4 text-[#22000E]">
        <UserAvatar user={ask.from} size={46} linkToProfile={false} />
        <span className="flex-1 text-[15px] font-bold leading-snug">{ask.from.displayName} чамаас нэг зүйл асуусан</span>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
    );
  }
  if (!pair) return null;
  const [left, right] = pair.side === "asker" ? [pair.me, pair.partner] : [pair.partner, pair.me];
  return (
    <Link href="/pair" className="game-card flex items-center gap-3.5 p-4">
      <PairAvatars left={left} right={right} size={44} />
      <span className="min-w-0 flex-1 pl-1">
        <span className="block font-display text-[15px] font-bold leading-tight tnum">{pair.days} хоног</span>
        <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{news(pair)}</span>
      </span>
      <PetArt kind={pair.pet.kind as PetKind} stage={pair.pet.stage} asleep={pair.pet.asleep} size={52} className="-my-2 flex-shrink-0" />
    </Link>
  );
}
