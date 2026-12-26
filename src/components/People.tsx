"use client";

import Link from "next/link";
import FriendButton, { type FriendshipState } from "@/components/FriendButton";
import UserAvatar from "@/components/UserAvatar";
import { useSuggestedUsers } from "@/lib/swr";

export type Person = { id: string; username: string; displayName: string; avatarUrl: string | null; level: number; equippedFrameValue?: string | null };
export type SuggestedUser = Person & { friendship: FriendshipState };

/** One line of a list of people: the face and the name lead to the profile, the button at the end does something */
export function PersonRow({ person, action, note, size = 42 }: { person: Person; action?: React.ReactNode; note?: string; size?: number }) {
  return (
    <li className="flex items-center gap-3 border-b border-border py-2.5 last:border-0">
      <Link href={`/users/${person.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <UserAvatar user={person} size={size} linkToProfile={false} />
        <span className="min-w-0">
          <span className="block truncate font-semibold leading-tight">{person.displayName}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{note ?? `${person.level}-р түвшин`}</span>
        </span>
      </Link>
      {action}
    </li>
  );
}

/** People this player may know, for pages that say nothing yet to somebody without friends */
export default function PeopleToMeet({ title = "Таньж магадгүй", limit = 6, className = "" }: { title?: string; limit?: number; className?: string }) {
  const { users } = useSuggestedUsers();
  if (users.length === 0) return null;
  return (
    <section className={`@container ${className}`}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <Link href="/users" className="-my-2 py-2 text-sm font-semibold text-volt">Бүгд</Link>
      </div>
      <ul className="split-list">
        {(users as SuggestedUser[]).slice(0, limit).map((p) => (
          <PersonRow key={p.id} person={p} action={<FriendButton userId={p.id} friendship={p.friendship} />} />
        ))}
      </ul>
    </section>
  );
}
