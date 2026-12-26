"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarHeart, ChevronRight, CircleHelp, Heart, History, Images, LogOut, Medal, PencilLine, Play, ScrollText, Sparkles, Tent, Trophy, Users } from "lucide-react";
import MediaThumb from "@/components/MediaThumb";
import TopBar from "@/components/TopBar";
import Sheet from "@/components/Sheet";
import EmptyState from "@/components/EmptyState";
import PlayerCard, { PillarMix } from "@/components/PlayerCard";
import QuestsNext from "@/components/QuestsNext";
import { SkeletonList } from "@/components/Skeleton";
import { useUser, useSubmissions, useFriendships, useSuggestedUsers } from "@/lib/swr";
import AvatarUpload from "@/components/AvatarUpload";
import BlockedPeople from "@/components/BlockedPeople";
import ProfileCompleteModal from "@/components/ProfileCompleteModal";
import DeleteAccount from "@/components/DeleteAccount";
import FriendButton from "@/components/FriendButton";
import { PersonRow, type Person, type SuggestedUser } from "@/components/People";
import { isPillar, type Pillar } from "@/lib/pillars";
import { inSideMenu } from "@/lib/places";

interface FriendshipRow {
  id: string;
  status: string;
  requester: Person;
  addressee: Person;
}

const LINKS = [
  { href: "/plus", label: "Plus ба багийн пасс", icon: Sparkles },
  { href: "/pair", label: "Хос", icon: Heart },
  { href: "/achievements", label: "Медаль", icon: Medal },
  { href: "/leaderboard", label: "Чансаа", icon: Trophy },
  { href: "/feed", label: "Найзуудын долоо хоног", icon: Users },
  { href: "/albums", label: "Дурсамжийн цомог", icon: Images },
  { href: "/history", label: "Quest-ийн түүх", icon: History },
  { href: "/certificate", label: "Гэрчилгээ", icon: ScrollText },
  { href: "/holidays", label: "Баяр ба мэндчилгээ", icon: CalendarHeart },
  { href: "/safe-mode", label: "Амралтын горим", icon: Tent },
  { href: "/help", label: "Тусламж", icon: CircleHelp },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, mutate } = useUser();
  const { submissions, isLoading: subLoading } = useSubmissions();
  const { friendships: accepted, mutate: mutateAccepted } = useFriendships("ACCEPTED");
  const { friendships: pending, mutate: mutatePending } = useFriendships("PENDING");
  const { users: suggested, mutate: mutateSuggested } = useSuggestedUsers();
  const [showLogout, setShowLogout] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  const incoming = (pending as FriendshipRow[]).filter((f) => f.addressee.id === user?.id);
  const friends = (accepted as FriendshipRow[]).map((f) => (f.requester.id === user?.id ? f.addressee : f.requester));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const approved = submissions.filter((s: any) => s.vetoStatus === "APPROVED");
  const mix: Record<Pillar, number> = { MOVE: 0, CREATE: 0, CONNECT: 0, KIND: 0, EXPLORE: 0 };
  for (const s of approved) if (isPillar(s.quest?.pillar)) mix[s.quest.pillar as Pillar]++;
  const unclaimed = user?.unclaimedAchievements ?? 0;

  function refreshFriendData() {
    mutateAccepted();
    mutatePending();
    mutateSuggested();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="relative">
      <TopBar
        overlay
        title="Профайл"
        rightAction={
          <button onClick={() => setShowEdit(true)} aria-label="Профайл засах" className="press flex h-11 w-11 items-center justify-center">
            <PencilLine size={20} aria-hidden="true" />
          </button>
        }
      />
      {isLoading || !user ? (
        <div className="skeleton-shimmer h-[27rem] lg:mx-8 lg:h-[22rem] lg:rounded-[2rem] xl:h-[15.25rem]" />
      ) : (
        <PlayerCard
          user={user}
          avatar={
            <AvatarUpload
              avatarUrl={user.avatarUrl}
              displayName={user.displayName}
              size={112}
              frameValue={user.equippedFrameValue}
              onScene
              onUpload={(url) =>
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                mutate((curr: any) => ({ ...curr, user: { ...curr?.user, avatarUrl: url } }), { revalidate: true })
              }
            />
          }
        />
      )}

      <div className="mx-auto max-w-xl space-y-10 px-4 pt-6 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-x-10 lg:space-y-0 lg:px-8 lg:pt-9 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-x-14">
        <div className="@container space-y-10">
          {unclaimed > 0 && (
            <Link href="/achievements" className="press flex items-center gap-3 rounded-2xl bg-neon-gold p-4 text-[#241800]">
              <Medal size={30} className="animate-wiggle flex-shrink-0" aria-hidden="true" />
              <span className="flex-1 font-bold leading-snug">{unclaimed} шагнал чамайг хүлээж байна</span>
              <ChevronRight size={22} aria-hidden="true" />
            </Link>
          )}

          <section>
            <h2 className="mb-4 font-display text-xl font-bold">Чи ямар тоглогч вэ?</h2>
            {subLoading ? <div className="skeleton-shimmer h-40 rounded-2xl" /> : <PillarMix counts={mix} />}
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-xl font-bold">Хийсэн зүйлс</h2>
              {approved.length > 0 && <Link href="/history" className="-my-2 py-2 text-sm font-semibold text-volt tnum">{approved.length} батлагдсан</Link>}
            </div>
            {subLoading ? (
              <SkeletonList count={2} />
            ) : submissions.length === 0 ? (
              <>
                <EmptyState title="Эхний зураг чинь энд гарна" text="Quest бүрийн зураг хадгалагдана. Нэг жилийн дараа харахад гоё.">
                  <Link href="/quests" className="btn-game">Эхний quest-ээ сонгох</Link>
                </EmptyState>
                <QuestsNext className="mt-4 lg:mt-10" />
              </>
            ) : (
              <ul className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-2xl @xl:grid-cols-4 @xl:gap-2 @xl:rounded-3xl">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {submissions.slice(0, 12).map((sub: any) => (
                  <li key={sub.id} className="[&:nth-child(n+10)]:hidden @xl:[&:nth-child(n+10)]:block">
                    <Link href={`/quests/${sub.questId}`} className="relative block aspect-square bg-secondary" aria-label={sub.quest?.title}>
                      <MediaThumb url={sub.mediaUrl} type={sub.mediaType} px={320} />
                      {sub.mediaType === "VIDEO" && <Play size={20} fill="#fff" className="absolute right-1.5 top-1.5 text-white drop-shadow" aria-hidden="true" />}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-10">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                Найзууд <span className="text-muted-foreground tnum">{friends.length}</span>
              </h2>
              <Link href="/users" className="flex min-h-11 items-center text-sm font-semibold text-volt">Хүн хайх</Link>
            </div>
            {incoming.length > 0 && (
              <ul className="mb-4 rounded-2xl bg-volt/12 px-4 py-1">
                {incoming.map((f) => (
                  <PersonRow
                    key={f.id}
                    person={f.requester}
                    action={<FriendButton userId={f.requester.id} friendship={{ id: f.id, status: "PENDING", direction: "incoming" }} onChange={refreshFriendData} />}
                  />
                ))}
              </ul>
            )}
            {friends.length === 0 ? (
              <p className="text-muted-foreground">Найз хараахан алга. Боссыг ганцаараа ялах хэцүү шүү.</p>
            ) : (
              <ul>{friends.map((p) => <PersonRow key={p.id} person={p} />)}</ul>
            )}
            {suggested.length > 0 && (
              <>
                <h3 className="mb-1 mt-6 font-bold">Таньж магадгүй</h3>
                <ul>
                  {(suggested as SuggestedUser[]).map((p) => (
                    <PersonRow key={p.id} person={p} action={<FriendButton userId={p.id} friendship={p.friendship} onChange={refreshFriendData} />} />
                  ))}
                </ul>
              </>
            )}
          </section>

          <nav aria-label="Бусад хуудас">
            <ul>
              {LINKS.map(({ href, label, icon: Icon }) => (
                <li key={href} className={`border-b border-border ${inSideMenu(href) ? "lg:hidden" : ""}`}>
                  <Link href={href} className="flex min-h-14 items-center gap-3.5 font-semibold transition-colors hover:text-volt">
                    <Icon size={21} className="text-muted-foreground" aria-hidden="true" />
                    <span className="flex-1">{label}</span>
                    <ChevronRight size={19} className="text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
              <li>
                <button onClick={() => setShowLogout(true)} className="flex min-h-14 w-full items-center gap-3.5 font-semibold text-neon-red">
                  <LogOut size={21} aria-hidden="true" /> Гарах
                </button>
              </li>
            </ul>
            <BlockedPeople />
            <p className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
              <Link href="/terms" className="flex min-h-11 items-center underline underline-offset-4">Үйлчилгээний нөхцөл</Link>
              <Link href="/privacy" className="flex min-h-11 items-center underline underline-offset-4">Нууцлал</Link>
            </p>
            <DeleteAccount />
          </nav>
        </div>
      </div>

      <Sheet open={showLogout} onClose={() => setShowLogout(false)} title="Бүртгэлээсээ гарах уу?">
        <p className="text-muted-foreground">XP, coin, найзууд чинь хэвээр үлдэнэ. Дараа дахин нэвтрэхэд болно.</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setShowLogout(false)} className="btn-game-outline flex-1">Үлдэх</button>
          <button onClick={logout} className="btn-game btn-pink flex-1">Гарах</button>
        </div>
      </Sheet>

      {/* Edit profile modal — reuses ProfileCompleteModal in edit mode */}
      <ProfileCompleteModal mode="edit" open={showEdit} onClose={() => setShowEdit(false)} />
    </div>
  );
}
