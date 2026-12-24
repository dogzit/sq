import { Heart } from "lucide-react";
import { hasFrame } from "@/components/AvatarFrame";
import UserAvatar from "@/components/UserAvatar";
import { isPairFrame, pairFrameBase } from "@/lib/pair-content";

export interface Person {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  equippedFrameValue?: string | null;
}

type Shown = Pick<Person, "displayName" | "avatarUrl"> & Partial<Person>;

/** Two people side by side. Without gap, so that the halves of a frame for two touch. */
export default function PairAvatars({ left, right, size, frames, link = false }: {
  left: Shown;
  right: Shown;
  size: number;
  /** Try on a frame for two */
  frames?: [string, string];
  link?: boolean;
}) {
  const worn = [left, right].map((p, i) => frames?.[i] ?? p.equippedFrameValue);
  const matching = isPairFrame(worn[0]) && worn[0] !== worn[1] && pairFrameBase(worn[0]!) === pairFrameBase(worn[1] ?? "");
  return (
    <span className="relative inline-flex">
      <UserAvatar user={left} size={size} linkToProfile={link} frameValue={worn[0]} />
      <UserAvatar user={right} size={size} linkToProfile={link} frameValue={worn[1]} />
      {!matching && (
        <span className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#1B1230] text-[#FF6BA6]" style={{ width: size * 0.38, height: size * 0.38, marginTop: worn.some(hasFrame) ? size * 0.3 : 0 }}>
          <Heart size={size * 0.24} fill="currentColor" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}
