"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import { Lock, PencilLine, Play, Tent } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import MediaThumb from "@/components/MediaThumb";
import TopBar from "@/components/TopBar";
import PairAvatars, { type Person } from "@/components/pair/PairAvatars";
import PlayerCard from "@/components/PlayerCard";
import SafetyMenu from "@/components/SafetyMenu";
import UserAvatar from "@/components/UserAvatar";
import { PILLARS } from "@/lib/pillars";

interface ProfileData {
  user: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    xp: number;
    coins: number;
    level: number;
    streak: number;
    createdAt: string;
    age: number | null;
    isCamping: boolean;
    equippedFrameValue: string | null;
    equippedTitle: string | null;
    interests: string[];
    isProfileComplete: boolean;
    _count: { submissions: number; achievements: number };
  };
  /** Only when both of them show it */
  partner: (Person & { days: number }) | null;
  isSelf: boolean;
  /** Not a friend or a lobby mate, so the photos are hidden */
  limited: boolean;
  /** False for an adult and a minor who do not know each other */
  canAsk: boolean;
  /** I have blocked this person */
  blocked: boolean;
  friendship: { id: string; status: string; direction: "outgoing" | "incoming" } | null;
  friendCount: number;
  recentSubmissions: Array<{
    id: string;
    mediaUrl: string;
    mediaType: "IMAGE" | "VIDEO";
    caption: string | null;
    createdAt: string;
    quest: { title: string };
  }>;
}

export default function PublicProfilePage() {
  const params = useParams();
  const router = useRouter();
  const username = params.username as string;

  const [data, setData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/users/${username}`);
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Хэрэглэгч олдсонгүй");
        return;
      }
      const d = await res.json();
      setData(d);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  async function sendRequest() {
    if (!data) return;
    setBusy(true);
    try {
      const res = await fetch("/api/friendships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addresseeId: data.user.id }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Алдаа гарлаа");
        return;
      }
      toast.success(d.autoAccepted ? "Найз болов!" : "Хүсэлт илгээгдлээ");
      load();
    } finally {
      setBusy(false);
    }
  }

  async function respond(action: "ACCEPT" | "DECLINE") {
    if (!data?.friendship) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/friendships/${data.friendship.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        toast.error("Алдаа гарлаа");
        return;
      }
      toast.success(action === "ACCEPT" ? "Найз болов!" : "Хүсэлтийг татгалзлаа");
      load();
    } finally {
      setBusy(false);
    }
  }

  async function unblock() {
    if (!data) return;
    setBusy(true);
    try {
      const res = await fetch("/api/blocks", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: data.user.id }) });
      if (!res.ok) return void toast.error("Алдаа гарлаа");
      load();
    } finally {
      setBusy(false);
    }
  }

  async function unfriend() {
    if (!data?.friendship) return;
    if (data.friendship.status === "ACCEPTED" && !(await askConfirm({ title: "Найзаас хасах уу?", yes: "Хасах", danger: true }))) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/friendships/${data.friendship.id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Алдаа гарлаа");
        return;
      }
      toast.success("Хасагдлаа");
      load();
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <>
        <TopBar showBack title="" />
        <div className="skeleton-shimmer h-[27rem] lg:mx-8 lg:h-[22rem] lg:rounded-[2rem] xl:h-[15.25rem]" />
      </>
    );
  }

  if (!data) {
    return (
      <>
        <TopBar showBack title="Олдсонгүй" />
        <div className="mx-auto max-w-xl px-4 lg:max-w-3xl lg:px-8 lg:pt-4">
          <EmptyState title="Ийм хүн алга" text="Нэрээ солисон байж магадгүй.">
            <Link href="/users" className="btn-game">Хүн хайх</Link>
          </EmptyState>
        </div>
      </>
    );
  }

  const { user, isSelf, friendship } = data;
  const isFriend = friendship?.status === "ACCEPTED";

  return (
    <div className="relative">
      <TopBar
        overlay
        showBack
        title=""
        rightAction={
          isSelf ? (
            <button onClick={() => router.push("/profile")} aria-label="Профайл засах" className="press flex h-11 w-11 items-center justify-center">
              <PencilLine size={20} aria-hidden="true" />
            </button>
          ) : (
            <SafetyMenu kind="USER" person={user} onBlocked={load} />
          )
        }
      />
      <PlayerCard user={user} avatar={<UserAvatar user={user} size={112} linkToProfile={false} />} />

      <div className="mx-auto flex max-w-xl flex-col gap-9 px-4 pt-6 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-x-10 lg:px-8 lg:pt-9 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-x-14">
        <div className="space-y-9 empty:hidden lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {user.isCamping && (
            <p className="flex items-center gap-2.5 rounded-2xl bg-secondary px-4 py-3 text-[15px]">
              <Tent size={20} aria-hidden="true" /> Амралтын горимтой. Утаснаасаа хол байгаа.
            </p>
          )}

          {data.blocked && (
            <div className="rounded-2xl bg-secondary p-4">
              <p className="leading-relaxed">Чи энэ хүнийг блоклосон. Бие биенээ хайж олох, урих, газрын зураг дээр харах боломжгүй.</p>
              <button onClick={unblock} disabled={busy} className="btn-game-outline mt-3 w-full">Блокоос гаргах</button>
            </div>
          )}

          {!isSelf && !data.blocked && (
            <div className="flex gap-3 empty:hidden lg:flex-col">
              {isFriend ? (
                <>
                  <button onClick={() => router.push(`/games?opponent=${user.username}`)} className="btn-game flex-1">Тоглоомд дуудах</button>
                  <button onClick={unfriend} disabled={busy} className="btn-game-outline">Найзаас хасах</button>
                </>
              ) : friendship?.status === "PENDING" && friendship.direction === "outgoing" ? (
                <button onClick={unfriend} disabled={busy} className="btn-game-outline flex-1">Хүсэлтээ цуцлах</button>
              ) : friendship?.status === "PENDING" ? (
                <>
                  <button onClick={() => respond("ACCEPT")} disabled={busy} className="btn-game flex-1">Найз болох</button>
                  <button onClick={() => respond("DECLINE")} disabled={busy} className="btn-game-outline">Татгалзах</button>
                </>
              ) : data.canAsk && (
                <button onClick={sendRequest} disabled={busy} className="btn-game flex-1">Найз болох</button>
              )}
            </div>
          )}

          {data.partner && (
            <Link href={isSelf ? "/pair" : `/users/${data.partner.username}`} className="press flex items-center gap-4 rounded-2xl bg-secondary p-4">
              <PairAvatars left={user} right={data.partner} size={52} />
              <span className="min-w-0">
                <span className="block truncate font-bold leading-snug">Хос: {data.partner.displayName}</span>
                <span className="block text-sm text-muted-foreground tnum">{data.partner.days} хоног</span>
              </span>
            </Link>
          )}
        </div>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-xl font-bold">Хийсэн зүйлс</h2>
            <span className="text-sm text-muted-foreground tnum">
              {user._count.submissions} quest, {data.friendCount} найз
            </span>
          </div>
          {data.recentSubmissions.length === 0 ? (
            data.limited ? (
              <EmptyState
                title="Зургууд нь түгжээтэй"
                text="Зургийг нь найзууд, багийнхан нь л харна."
                art={
                  <span className="grid grid-cols-3 gap-2">
                    {PILLARS.slice(0, 3).map((p) => (
                      <span key={p} className="flex h-24 w-20 items-center justify-center rounded-2xl bg-secondary text-muted-foreground"><Lock size={24} /></span>
                    ))}
                  </span>
                }
              />
            ) : (
              <EmptyState title="Эхний quest нь хүлээж байна" text="Батлагдсан quest хараахан алга. Хамт хийвэл хоёуланд чинь зураг үлдэнэ.">
                <Link href="/quests" className="btn-game">Quest сонгох</Link>
              </EmptyState>
            )
          ) : (
            <ul className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-2xl lg:gap-2 lg:rounded-3xl">
              {data.recentSubmissions.map((s) => (
                <li key={s.id} className="relative aspect-square bg-secondary">
                  <MediaThumb url={s.mediaUrl} type={s.mediaType} alt={s.quest.title} px={400} />
                  {s.mediaType === "VIDEO" && <Play size={20} fill="#fff" className="absolute right-1.5 top-1.5 text-white drop-shadow" aria-hidden="true" />}
                </li>
              ))}
            </ul>
          )}
        </section>

        {user.isProfileComplete && (user.interests?.length > 0 || user.age !== null) && (
          <section>
            <h2 className="mb-3 font-display text-xl font-bold">Сонирхол</h2>
            {user.interests?.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {user.interests.map((i) => (
                  <li key={i} className="rounded-xl bg-secondary px-3 py-1.5 text-sm font-semibold">{i}</li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm text-muted-foreground">
              {user.age !== null && `${user.age} настай, `}
              {new Date(user.createdAt).getFullYear()} оны {new Date(user.createdAt).getMonth() + 1}-р сараас тоглож байна
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
