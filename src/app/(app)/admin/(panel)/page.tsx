"use client";

import Link from "next/link";
import { ChevronRight, CircleCheck, Download } from "lucide-react";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { ADMIN_NAV } from "@/lib/admin/nav";
import { Row } from "@/components/admin/ui";
import UserAvatar from "@/components/UserAvatar";
import { formatTimeAgo } from "@/lib/utils";

const H2 = "font-display text-xl font-bold leading-tight";

export default function AdminDashboardPage() {
  const { data } = useAdmin();
  if (!data) return null;
  const s = data.stats;

  const waiting = [
    ...data.inbox.classRequests.map((it) => ({ id: it.id, href: "/admin/lobbies", user: it.owner, title: `${it.name}, ${it.school}`, kind: "Анги", at: it.updatedAt })),
    ...data.inbox.pendingSubmissions.map((it) => ({ id: it.id, href: it.quest ? `/quests/${it.quest.id}` : "/admin/submissions", user: it.user, title: it.quest?.title ?? "Устсан quest", kind: "Зураг", at: it.createdAt })),
    ...data.inbox.pendingQuestTemplates.map((it) => ({ id: it.id, href: "/admin/quest-templates", user: it.creator, title: it.title, kind: "Quest санал", at: it.createdAt })),
    ...data.inbox.pendingTrivia.map((it) => ({ id: it.id, href: "/admin/trivia", user: it.creator, title: it.question, kind: "Асуулт", at: it.createdAt })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const stats = [
    { label: "хүн", value: s.userCount, extra: s.last24hUserCount ? `+${s.last24hUserCount} өнөөдөр` : null },
    { label: "баг", value: s.lobbyCount, extra: null },
    { label: "илгээсэн зураг", value: s.submissionCount, extra: s.last24hSubmissionCount ? `+${s.last24hSubmissionCount} өнөөдөр` : null },
    { label: "нээлттэй quest", value: s.activeQuestCount, extra: `нийт ${s.questCount.toLocaleString()}` },
  ];

  return (
    <div className="space-y-10">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.label} className="flex flex-col">
            <dt className="order-2 text-sm text-muted-foreground">{x.label}</dt>
            <dd className="order-1 font-display text-3xl font-black leading-none tnum">{x.value.toLocaleString()}</dd>
            {x.extra && <dd className="order-3 text-sm text-volt tnum">{x.extra}</dd>}
          </div>
        ))}
      </dl>

      <section>
        <h2 className={H2}>Чамайг хүлээж байна</h2>
        {waiting.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-muted-foreground"><CircleCheck size={20} className="text-volt" aria-hidden="true" /> Бүгд шийдэгдсэн.</p>
        ) : (
          <ul className="mt-2">
            {waiting.map((w) => (
              <li key={w.id} className="border-b border-border last:border-0">
                <Link href={w.href} className="press flex min-h-16 items-center gap-3 py-2.5">
                  <UserAvatar user={w.user} size={38} linkToProfile={false} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{w.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">{w.kind}, {w.user.displayName}, {formatTimeAgo(new Date(w.at))}</span>
                  </span>
                  <ChevronRight size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="lg:hidden">
        <h2 className={H2}>Удирдах</h2>
        <ul className="mt-2">
          {ADMIN_NAV.slice(1).map(({ href, label, icon: Icon, count }) => {
            const n = count?.(s) ?? 0;
            return (
              <li key={href} className="border-b border-border last:border-0">
                <Link href={href} className="press flex min-h-14 items-center gap-3.5">
                  <Icon size={21} className="text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1 font-medium">{label}</span>
                  {n > 0 && <span className="font-bold text-neon-pink tnum">{n}</span>}
                  <ChevronRight size={18} className="text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className={H2}>Нөлөөний тоо</h2>
        <p className="mt-1 max-w-[60ch] text-muted-foreground">Долоо хоног бүрийн бодит тоо, нэр хаяггүй. Элсэлтийн материал, тайланд хавсаргаж болно.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/api/admin/impact" download className="btn-game-outline inline-flex items-center gap-2"><Download size={18} aria-hidden="true" /> CSV татах</a>
          <Link href="/impact" className="btn-game-outline">Нийтийн хуудас</Link>
        </div>
      </section>

      <section>
        <h2 className={H2}>Шинэ хүмүүс</h2>
        <ul className="mt-2">
          {data.recentUsers.slice(0, 6).map((u) => (
            <Row key={u.id} lead={<UserAvatar user={{ ...u, avatarUrl: null }} size={38} />} title={u.displayName} detail={`@${u.username}, ${formatTimeAgo(new Date(u.createdAt))}`}>
              <span className="text-sm text-muted-foreground tnum">{u.level}-р түвшин</span>
            </Row>
          ))}
        </ul>
      </section>
    </div>
  );
}
