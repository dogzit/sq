"use client";

import { AnimatePresence, motion } from "framer-motion";

/** One question above the navigation bar, or in the corner of a computer screen, with a "later" and a "yes". */
export default function BottomPrompt({ open, icon, title, text, action, busy, onAction, onLater }: {
  open: boolean;
  icon: React.ReactNode;
  title: string;
  text: string;
  action: string;
  busy?: boolean;
  onAction: () => void;
  onLater: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-bottom-prompt=""
          initial={{ y: 140, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 140, opacity: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30 }}
          className="fixed inset-x-3 bottom-[calc(5.9rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-3xl bg-card p-4 shadow-2xl ring-1 ring-border lg:inset-x-auto lg:bottom-8 lg:right-8 lg:w-[25rem] lg:p-5"
          role="dialog"
          aria-label={title}
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-volt text-ink">{icon}</span>
            <div className="min-w-0">
              <h2 className="font-bold leading-snug">{title}</h2>
              <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{text}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <button onClick={onLater} disabled={busy} className="btn-game-outline flex-1">Дараа</button>
            <button onClick={onAction} disabled={busy} className="btn-game flex-1">{busy ? "Түр хүлээ..." : action}</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
