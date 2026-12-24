"use client";

import UserAvatar from "@/components/UserAvatar";
import { INVITE_FRAME } from "@/lib/invite-rules";

type Face = { displayName: string; avatarUrl?: string | null };

/** Two friends in the same bracelet, next to the words that say how they get it */
export default function InvitePrize({ faces, className, children }: { faces: [Face, Face]; className: string; children: React.ReactNode }) {
  return (
    <div className={`flex items-center gap-5 rounded-2xl py-4 pl-5 pr-4 ${className}`}>
      <span className="flex flex-shrink-0 gap-2.5" aria-hidden="true">
        {faces.map((face, i) => <UserAvatar key={i} user={face} size={44} linkToProfile={false} frameValue={INVITE_FRAME} />)}
      </span>
      <p className="text-sm leading-snug">{children}</p>
    </div>
  );
}
