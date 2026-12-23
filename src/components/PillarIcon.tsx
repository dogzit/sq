import { Compass, Footprints, HandHeart, MessagesSquare, Palette, type LucideProps } from "lucide-react";
import type { Pillar } from "@/lib/pillars";

const ICONS = {
  MOVE: Footprints,
  CREATE: Palette,
  CONNECT: MessagesSquare,
  KIND: HandHeart,
  EXPLORE: Compass,
} as const;

export default function PillarIcon({ pillar, ...props }: { pillar: Pillar } & LucideProps) {
  const Icon = ICONS[pillar];
  return <Icon aria-hidden="true" {...props} />;
}
