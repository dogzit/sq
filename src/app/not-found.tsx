import Link from "next/link";
import BossMessage from "@/components/BossMessage";

export default function NotFound() {
  return (
    <BossMessage boss="AUTOPLAY" title="Энд юу ч алга" text="Холбоос хуучирсан эсвэл буруу байна. Нүүр хуудаснаас үргэлжлүүлээрэй.">
      <Link href="/dashboard" className="btn-game w-full !py-4 text-base">Нүүр хуудас</Link>
    </BossMessage>
  );
}
