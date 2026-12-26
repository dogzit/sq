"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { Plus } from "lucide-react";
import { SnowBank, SnowCap } from "@/components/holiday/SnowBank";
import ProveList from "@/components/ProveList";
import { shownEvent } from "@/lib/events";
import { buzz } from "@/lib/haptics";
import { ADMIN, EVENT, PLACES, TABS } from "@/lib/places";
import { useQuests, useUser } from "@/lib/swr";

/** Opens from the middle button: prove a quest now, or go anywhere else in the app. */
function ActionSheet({ onClose, isAdmin }: { onClose: () => void; isAdmin: boolean }) {
  const drag = useDragControls();
  const places = [...(shownEvent() ? [EVENT] : []), ...PLACES, ...(isAdmin ? [ADMIN] : [])];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div className="fixed inset-0 z-[60] lg:hidden" initial="hidden" animate="show" exit="hidden">
      <motion.button
        aria-label="Хаах"
        onClick={onClose}
        variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0 h-full w-full bg-black/65"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Бүх цэс"
        variants={{ hidden: { y: "100%" }, show: { y: 0 } }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => (info.offset.y > 90 || info.velocity.y > 600) && onClose()}
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[86dvh] max-w-2xl overflow-y-auto rounded-t-[1.75rem] border-t border-border bg-card px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
      >
        <div onPointerDown={(e) => drag.start(e)} className="flex cursor-grab touch-none justify-center py-3.5">
          <span className="h-1.5 w-11 rounded-full bg-muted-foreground/40" />
        </div>

        <h2 className="font-display text-lg font-bold">Юу хийсэн бэ?</h2>
        <ProveList onPick={onClose} />

        <nav aria-label="Бусад хуудас" className="mt-6 grid grid-cols-4 gap-x-1 gap-y-4">
          {places.map(({ href, label, icon: Icon }, i) => (
            <motion.div
              key={href}
              variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { delay: 0.05 + i * 0.018 } } }}
            >
              <Link href={href} onClick={onClose} className="press flex flex-col items-center gap-1.5 text-center">
                <span className="flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-2xl bg-secondary text-foreground">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="text-[12px] font-medium leading-tight text-muted-foreground">{label}</span>
              </Link>
            </motion.div>
          ))}
        </nav>
      </motion.div>
    </motion.div>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  const { user } = useUser();
  const { quests } = useQuests();
  const [open, setOpen] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const votes = quests.reduce((n: number, q: any) => n + (q._count?.submissions ?? 0), 0);
  const badges: Record<string, number> = { "/quests": votes, "/profile": user?.unclaimedAchievements ?? 0 };

  const tab = ({ href, label, icon: Icon }: (typeof TABS)[number]) => {
    const active = pathname.startsWith(href);
    const badge = badges[href] ?? 0;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`press relative flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-1 ${active ? "text-volt" : "text-muted-foreground"}`}
      >
        {active && (
          <motion.span
            layoutId="nav-pill"
            className="absolute inset-x-2.5 inset-y-1 -z-10 rounded-2xl bg-secondary"
            transition={{ type: "spring", stiffness: 480, damping: 36 }}
          />
        )}
        <span className="relative">
          <Icon size={22} strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
          {badge > 0 && (
            <span className="absolute -right-2.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-neon-pink px-1 text-[10px] font-bold leading-none text-[#22000E] ring-2 ring-background">
              {badge > 9 ? "9+" : badge}
            </span>
          )}
        </span>
        <span className="text-[11px] font-semibold leading-none">{label}</span>
      </Link>
    );
  };

  return (
    <>
      <AnimatePresence>{open && <ActionSheet onClose={() => setOpen(false)} isAdmin={!!user?.isAdmin} />}</AnimatePresence>
      <nav
        data-floor
        aria-label="Үндсэн цэс"
        className="fixed inset-x-0 bottom-0 z-[70] border-t border-border bg-background lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <SnowBank />
        <div className="relative isolate mx-auto flex max-w-2xl items-center px-1">
          {TABS.slice(0, 2).map(tab)}
          <div className="flex w-[4.75rem] flex-shrink-0 justify-center">
            <button
              onClick={() => {
                buzz();
                setOpen((v) => !v);
              }}
              aria-label={open ? "Цэс хаах" : "Quest батлах, бүх цэс"}
              aria-expanded={open}
              className="btn-game -mt-6 flex h-[3.75rem] w-[3.75rem] items-center justify-center !rounded-[1.35rem] !p-0 ring-[5px] ring-background"
            >
              <motion.span animate={{ rotate: open ? 135 : 0 }} transition={{ type: "spring", stiffness: 420, damping: 24 }}>
                <Plus size={30} strokeWidth={3} aria-hidden="true" />
              </motion.span>
              <SnowCap />
            </button>
          </div>
          {TABS.slice(2).map(tab)}
        </div>
      </nav>
    </>
  );
}
