"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useWide } from "@/lib/use-wide";

/** A panel that slides up from the bottom, or a window in the middle of a computer screen. Closes on Escape, on the backdrop and on the cross. */
export default function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const wide = useWide();

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus moves only when the sheet opens or closes
  }, [open]);

  if (typeof document === "undefined") return null;
  // In the body, because a parent with a blur or a transform (the top bar) would trap a fixed panel
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[100]" initial="hidden" animate="show" exit="hidden">
          <motion.div variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }} className="absolute inset-0 bg-black/65" onClick={onClose} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            variants={wide ? { hidden: { opacity: 0, y: 20, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1 } } : { hidden: { y: "100%" }, show: { y: 0 } }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="absolute inset-x-0 bottom-0 mx-auto max-h-[86dvh] max-w-xl overflow-y-auto rounded-t-[1.75rem] border-t border-border bg-card px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 outline-none lg:top-0 lg:my-auto lg:h-fit lg:rounded-[1.75rem] lg:border lg:px-7 lg:pb-7 lg:pt-5"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold leading-tight">{title}</h2>
              <button onClick={onClose} aria-label="Хаах" className="press -mr-3 flex h-11 w-11 flex-shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
