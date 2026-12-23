"use client";

import { useState } from "react";
import Link from "next/link";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import UserAvatar from "@/components/UserAvatar";
import { useLeaderboard, useLobbies } from "@/lib/swr";

const rankEmoji = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage() {
  const [lobbyId, setLobbyId] = useState("");
  const { lobbies } = useLobbies();
  const { leaderboard, isLoading, isError } = useLeaderboard(lobbyId || undefined);

  return (
    <>
      <TopBar
        title="Leaderboard"
        showBack
        rightAction={
          <Link
            href="/users"
            className="text-xs px-3 py-1.5 rounded-full font-semibold bg-neon-purple/10 text-neon-purple"
          >
            Хүмүүс
          </Link>
        }
      />

      <div className="px-4 py-4 space-y-2 max-w-2xl mx-auto">
        {lobbies.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {[{ id: "", name: "🌍 Бүгд" }, ...lobbies].map((l: { id: string; name: string }) => (
              <button
                key={l.id}
                onClick={() => setLobbyId(l.id)}
                aria-pressed={lobbyId === l.id}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  lobbyId === l.id
                    ? "bg-neon-purple text-white"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {l.name}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <SkeletonList count={5} />
        ) : isError ? (
          <div className="game-card p-8 text-center text-sm text-muted-foreground">
            Уншиж чадсангүй. Дахин оролдоно уу.
          </div>
        ) : (
          <AnimatedList className="space-y-2">
            {leaderboard.map((entry: any) => (
              <AnimatedItem key={entry.id}>
                <Link
                  href={`/users/${entry.username}`}
                  className={`game-card p-3.5 flex items-center gap-3 hover:border-neon-purple/40 transition-all ${entry.rank <= 3 ? "ring-1 ring-neon-purple/20" : ""}`}
                >
                  <div className="w-8 text-center text-lg font-bold flex-shrink-0">
                    {entry.rank <= 3 ? rankEmoji[entry.rank - 1] : (
                      <span className="text-muted-foreground text-sm font-mono">#{entry.rank}</span>
                    )}
                  </div>
                  <UserAvatar user={entry} size={40} linkToProfile={false} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{entry.displayName}</div>
                    {entry.customTitle && (
                      <div className="text-[11px] font-semibold text-neon-purple text-glow-purple truncate">
                        {entry.customTitle}
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      @{entry.username} · Lvl {entry.level} · {entry.streak} streak
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-mono text-base font-bold text-neon-gold text-glow-gold">
                      {entry.xpInLobby ?? entry.xp}
                    </div>
                    <div className="text-[10px] text-muted-foreground">XP</div>
                  </div>
                </Link>
              </AnimatedItem>
            ))}
          </AnimatedList>
        )}
      </div>
    </>
  );
}
