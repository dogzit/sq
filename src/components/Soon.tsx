"use client";

import { useState } from "react";
import { motion, useAnimationControls } from "framer-motion";
import { FlaskConical, Lock } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { BETA, FEATURES, SOON, type Feature } from "@/lib/features";
import { buzz } from "@/lib/haptics";

/** Says in two words how far a feature is. Nothing for a finished one. */
export function StateTag({ feature, soon = SOON, className = "" }: { feature: Feature; soon?: string; className?: string }) {
  const state = FEATURES[feature];
  if (state === "open") return null;
  const Icon = state === "soon" ? Lock : FlaskConical;
  return (
    <span className={`inline-flex flex-shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 font-sans text-xs font-bold leading-none ${state === "soon" ? "bg-[#FFC83D] text-[#241800]" : "bg-[#3DD9FF] text-[#00202A]"} ${className}`}>
      <Icon size={13} strokeWidth={2.6} aria-hidden="true" /> {state === "soon" ? soon : BETA}
    </span>
  );
}

const SAYS = [
  "Тсс. Яг одоо хийж байна.",
  "Түлхүүрийг нь цутгаж байна. Халуун шүү.",
  "Дахиад дарсан ч онгойхгүй ээ.",
  "Босс түлхүүрийг минь залгичихсан!",
  "Чи их тэвчээргүй юм аа. Таалагдаж байна.",
];

/** The lock on a closed door. It rattles when somebody pulls at it, and it has something to say every time. */
function LockFriend({ feature }: { feature: Feature }) {
  const [pulls, setPulls] = useState(0);
  const body = useAnimationControls();
  function pull() {
    setPulls((n) => n + 1);
    buzz([12, 30, 12]);
    body.start({ rotate: [0, -11, 9, -7, 5, -2, 0], y: [0, 3, 0], transition: { duration: 0.55 } });
  }
  return (
    <div onClick={pull} className="relative cursor-pointer select-none pr-28 pt-12 @2xl:pr-40">
      <motion.svg viewBox="0 0 160 190" className="h-44 w-auto drop-shadow-[0_10px_18px_rgba(0,0,0,.35)]" animate={body} style={{ originX: 0.5, originY: 0.12 }}>
        <g stroke="#1B1230" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
          <path d="M42 92V56a38 38 0 0 1 76 0v36" fill="none" stroke="#1B1230" strokeWidth="27" />
          <path d="M42 92V56a38 38 0 0 1 76 0v36" fill="none" stroke="#C9C4DC" strokeWidth="13" />
          <rect x="16" y="80" width="128" height="102" rx="26" fill="#FFC83D" />
          <path d="M28 150c10 18 26 24 52 24s44-6 52-22" fill="none" stroke="#E09A12" strokeWidth="8" />
          <motion.g animate={{ scaleY: [1, 1, 0.08, 1, 1] }} transition={{ duration: 4.2, times: [0, 0.46, 0.49, 0.52, 1], repeat: Infinity }} style={{ originX: "50%", originY: "50%" }}>
            <circle cx="56" cy="113" r="13" fill="#fff" strokeWidth="5" />
            <circle cx="104" cy="113" r="13" fill="#fff" strokeWidth="5" />
            <circle cx="59" cy="115" r="4.5" fill="#1B1230" stroke="none" />
            <circle cx="101" cy="115" r="4.5" fill="#1B1230" stroke="none" />
          </motion.g>
          <path d="M80 128a11 11 0 0 1 6 20l3 14H71l3-14a11 11 0 0 1 6-20Z" fill="#1B1230" strokeWidth="2" />
        </g>
      </motion.svg>
      <motion.span
        key={pulls}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 20 }}
        className="absolute left-[7.2rem] top-0 w-[11.5rem] origin-bottom-left rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 text-left text-[15px] font-bold leading-snug text-[#14101F] shadow-lg"
      >
        {SAYS[pulls % SAYS.length]}
      </motion.span>
      <StateTag feature={feature} className="absolute bottom-1 left-[8.2rem] -rotate-6 !px-3 !py-2 !text-[15px] shadow-lg" />
    </div>
  );
}

/** Stands where a feature will be: what it is, that it is being made, and something to do until then. */
export default function Soon({ feature, title, text, bare, children }: { feature: Feature; title: string; text: string; bare?: boolean; children?: React.ReactNode }) {
  return (
    <EmptyState art={<LockFriend feature={feature} />} title={title} text={text} bare={bare}>{children}</EmptyState>
  );
}
