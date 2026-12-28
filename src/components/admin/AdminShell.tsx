"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Lock, TriangleAlert } from "lucide-react";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { ADMIN_NAV, isActive } from "@/lib/admin/nav";
import ThemeToggle from "@/components/ThemeToggle";
import { SkeletonList } from "@/components/Skeleton";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { data, error } = useAdmin();
  const pathname = usePathname();
  const tabs = useRef<HTMLDivElement>(null);
  const ready = !!data;

  // On a phone the tab row is longer than the screen: keep the open one in view
  useEffect(() => {
    const on = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (on && tabs.current) tabs.current.scrollLeft = on.offsetLeft - 16;
  }, [pathname, ready]);

  if (error || !data) {
    const denied = error === "Access denied";
    return (
      <>
        <Bar title="Админ" back="/dashboard" />
        {!error ? (
          <div className="mx-auto max-w-7xl px-4 py-6"><SkeletonList count={6} /></div>
        ) : (
          <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
            {denied ? <Lock size={40} className="text-neon-gold" aria-hidden="true" /> : <TriangleAlert size={40} className="text-neon-red" aria-hidden="true" />}
            <h2 className="mt-4 font-display text-xl font-bold">{denied ? "Энд зөвхөн админ орно" : "Уншиж чадсангүй"}</h2>
            {!denied && <p className="mt-1 max-w-sm break-words text-muted-foreground">{error}</p>}
          </div>
        )}
      </>
    );
  }

  const section = ADMIN_NAV.find((n) => isActive(n.href, pathname));
  const badge = (count: number) => count > 0 && (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-neon-pink px-1.5 text-[12px] font-bold text-[#22000E] tnum">{count > 99 ? "99+" : count}</span>
  );

  return (
    <>
      <Bar title={section?.label ?? "Админ"} back={pathname === "/admin" ? "/dashboard" : section && pathname !== section.href ? section.href : "/admin"} />

      <div className="mx-auto max-w-7xl lg:flex lg:gap-10 lg:px-6 lg:py-6">
        <nav aria-label="Админ цэс" className="hidden w-60 flex-shrink-0 lg:block">
          <ul className="sticky top-20 space-y-1">
            {ADMIN_NAV.map(({ href, label, icon: Icon, count }) => {
              const active = isActive(href, pathname);
              return (
                <li key={href}>
                  <Link href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${active ? "bg-volt text-ink" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
                    <Icon size={19} aria-hidden="true" />
                    <span className="flex-1">{label}</span>
                    {badge(count?.(data.stats) ?? 0)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {pathname !== "/admin" && (
          <nav aria-label="Админ цэс" className="border-b border-border lg:hidden">
            <div ref={tabs} className="hide-scrollbar relative flex gap-2 overflow-x-auto px-4 py-2">
              {ADMIN_NAV.slice(1).map(({ href, label, icon: Icon, count }) => {
                const active = isActive(href, pathname);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex h-11 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold ${active ? "bg-volt text-ink" : "bg-secondary text-muted-foreground"}`}>
                    <Icon size={17} aria-hidden="true" /> {label} {badge(count?.(data.stats) ?? 0)}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        <div className="min-w-0 flex-1 px-4 pt-5 lg:px-0 lg:pt-0">{children}</div>
      </div>
    </>
  );
}

function Bar({ title, back }: { title: string; back: string }) {
  return (
    <header data-floor className="sticky top-[env(safe-area-inset-top)] z-40 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[3.75rem] max-w-7xl items-center justify-between px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-1">
          <Link href={back} aria-label="Буцах" className="press -ml-3 flex h-11 w-11 flex-shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
            <ArrowLeft size={22} aria-hidden="true" />
          </Link>
          <h1 className="truncate font-display text-[1.05rem] font-bold">{title}</h1>
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}
