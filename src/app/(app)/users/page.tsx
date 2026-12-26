"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import UserAvatar from "@/components/UserAvatar";
import FriendButton, { type FriendshipState } from "@/components/FriendButton";

interface DiscoverUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
  xp: number;
  streak: number;
  friendship: FriendshipState;
}

function Discover({ first }: { first: string }) {
  const [users, setUsers] = useState<DiscoverUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(first);

  async function load(signal?: AbortSignal) {
    setLoading(true);
    try {
      const res = await fetch(`/api/users?q=${encodeURIComponent(q)}`, { signal });
      if (!res.ok) return;
      const d = await res.json();
      setUsers(d.users || []);
    } catch {
      // aborted
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => load(ctrl.signal), 200);
    return () => {
      ctrl.abort();
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="@container mx-auto max-w-xl px-4 py-4 lg:max-w-none lg:px-8">
      <label className="relative block">
        <span className="sr-only">Хүн хайх</span>
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Нэр эсвэл @username"
          className="h-13 w-full rounded-2xl border border-border bg-secondary pl-12 pr-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </label>

      {loading ? (
        <div className="mt-4"><SkeletonList count={6} /></div>
      ) : users.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          {q ? `«${q}» гэдэг хүн олдсонгүй.` : "Профайлаа бөглөсөн хүн хараахан алга."}
        </p>
      ) : (
        <ul className="split-list mt-2">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
              <Link href={`/users/${u.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                <UserAvatar user={u} size={48} linkToProfile={false} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold leading-tight">{u.displayName}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {u.level}-р түвшин
                  </span>
                </span>
              </Link>
              <FriendButton userId={u.id} friendship={u.friendship} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The search field of the right column on a computer leads here with ?q= */
const FromAddress = () => {
  const q = useSearchParams().get("q") ?? "";
  return <Discover key={q} first={q} />;
};

export default function DiscoverUsersPage() {
  return (
    <>
      <TopBar showBack title="Хүмүүс" />
      <Suspense>
        <FromAddress />
      </Suspense>
    </>
  );
}
