"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { SecretBrief } from "@/lib/secret";
import { outWords } from "@/lib/secret-content";
import { useSeen } from "@/lib/secret-seen";
import { useLobbies, useUser } from "@/lib/swr";
import GiftBox from "./GiftBox";

interface Team {
  id: string;
  name: string;
  kind: string;
  members: { userId: string; role: string }[];
  secret: SecretBrief | null;
}

/** A teacher does not play, but may draw. Null when there is nothing to tell. */
function news(game: SecretBrief, seen: { parcels: number; out: boolean }, teaches: boolean): string | null {
  const { stage, playing, count, parcels, day, left } = game;
  if (stage === "joining") return playing || teaches ? `${count} хүн нэгдсэн. Удахгүй сугална` : `${count} хүн нэгдсэн. Чи ч бас нэгдэх үү?`;
  if (!playing) return null;
  if (stage === "out") return seen.out ? null : "Нууц задарлаа! Хэн байсан бэ?";
  if (parcels > seen.parcels) return "Чамд илгээмж ирсэн байна";
  return `Нууц ${outWords(day, left)} задарна`;
}

function Row({ team, game, myId }: { team: Team; game: SecretBrief; myId: string }) {
  const teaches = team.kind === "CLASSROOM" && team.members.some((m) => m.userId === myId && m.role !== "MEMBER");
  const text = news(game, useSeen(game.id, myId), teaches);
  if (!text) return null;
  return (
    <Link href={`/secret?team=${team.id}`} className="game-card flex items-center gap-4 p-4">
      <GiftBox className="w-14 flex-shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[15px] font-bold leading-tight">Нууц найз</span>
        <span className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground [text-wrap:balance]">{text}</span>
      </span>
      <ChevronRight size={20} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

/** On the first page, only while a team of this person plays */
export default function SecretCard() {
  const { user } = useUser();
  const { lobbies } = useLobbies();
  return user && (lobbies as Team[]).map((t) => t.secret && <Row key={t.id} team={t} game={t.secret} myId={user.id} />);
}
