"use client";

import type { CSSProperties } from "react";
import { useIsDark, useTheme } from "@/components/ThemeProvider";
import { buzz } from "@/lib/haptics";

/** The stars come out one after another: place, size */
const STARS = [[6.5, 13, 0.7], [10, 6, 1], [16.5, 10.5, 0.6], [19, 5, 0.75], [24, 9, 1]] as const;

/** The sun and the moon, and the light around them. Under a finger they reach for the other side. */
const KNOB = "absolute left-1 top-1 h-4.5 w-4.5 rounded-full transition-[translate,width,scale,box-shadow] [transition-duration:500ms,200ms,300ms,500ms] ease-[cubic-bezier(0.34,1.3,0.5,1)] group-active:w-5.5 dark:translate-x-5.5 dark:group-active:translate-x-4.5";

let turning: ViewTransition | undefined;

/** The light of the day spreads out of the switch over the page, or goes back into it. Without that picture the page just changes. */
function turnPage(button: HTMLElement, to: "light" | "dark", change: () => void) {
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();

  root.dataset.turning = to;
  button.style.viewTransitionName = "sky-switch";
  const turn = (turning = document.startViewTransition(change));

  turn.ready.then(
    () => {
      // Measured in the picture of the page: on a phone it also covers the place behind the address bar
      const page = getComputedStyle(root, "::view-transition-group(root)");
      const box = getComputedStyle(root, "::view-transition-group(sky-switch)");
      const { e, f } = new DOMMatrixReadOnly(box.transform);
      const x = e + parseFloat(box.width) / 2;
      const y = f + parseFloat(box.height) / 2;
      const far = Math.hypot(Math.max(x, parseFloat(page.width) - x), Math.max(y, parseFloat(page.height) - y));
      const clipPath = [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`];
      if (to === "light") root.animate({ clipPath }, { duration: 600, easing: "cubic-bezier(0.6, 0, 0.3, 1)", pseudoElement: "::view-transition-new(root)" });
      else root.animate({ clipPath: clipPath.reverse() }, { duration: 500, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "forwards", pseudoElement: "::view-transition-old(root)" });
    },
    () => {}, // Pressed again before it began
  );

  turn.finished.finally(() => {
    if (turning !== turn) return;
    delete root.dataset.turning;
    button.style.viewTransitionName = "";
  });
}

/** Day or night, with one press. The picture follows the class of the page, so it is right before React wakes up. */
export default function ThemeToggle() {
  const { setTheme } = useTheme();
  const dark = useIsDark();

  function press(button: HTMLElement) {
    // A quick second press turns back what the first one has only begun
    const now = document.documentElement.dataset.turning ?? (dark ? "dark" : "light");
    const to = now === "dark" ? "light" : "dark";
    buzz(10);
    turnPage(button, to, () => setTheme(to));
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Харанхуй өнгө"
      title={dark ? "Гэрэлтэй болгох" : "Харанхуй болгох"}
      onClick={(e) => press(e.currentTarget)}
      className="sky-switch group relative block h-6.5 w-12 flex-shrink-0 cursor-pointer rounded-full before:absolute before:-inset-x-1 before:-inset-y-2.5"
    >
      <span className="absolute inset-0 overflow-hidden rounded-full bg-linear-to-b from-[#1C4FB8] via-[#4C93DE] to-[#BFE3F2]">
        <span className="absolute inset-0 bg-linear-to-b from-[#0F0B2B] via-[#241B5A] to-[#5A3F9E] opacity-0 transition-opacity duration-500 dark:opacity-100" />
        {/* The light around the sun and the moon lies behind the mountains */}
        <span className={`${KNOB} bg-white/25 shadow-[0_0_0_5px_rgba(255,255,255,0.25),0_0_0_11px_rgba(255,255,255,0.15)] group-hover:scale-140 dark:bg-white/12 dark:shadow-[0_0_0_5px_rgba(255,255,255,0.12),0_0_0_11px_rgba(255,255,255,0.07)]`} />
        <svg viewBox="0 0 52 28" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" style={{ "--wait": `${180 + i * 70}ms` } as CSSProperties} className="origin-center scale-0 transition-[scale] duration-300 [transform-box:fill-box] dark:scale-100 dark:delay-(--wait)" />
          ))}
          <path d="M31 13.5 a2.6 2.6 0 0 1 .4-5.2 a4 4 0 0 1 7.4-1.2 a3 3 0 0 1 4.6 2.2 a2.2 2.2 0 0 1 .3 4.2 Z" fill="#fff" className="transition-[translate,opacity] duration-500 dark:translate-x-4 dark:opacity-0" />
          <path d="M0 22 L6 17.5 L11 20 L18 14 L26 20.5 L35 15.5 L42 20 L47 17.5 L52 20 V28 H0 Z" className="fill-[#3A6DB0] transition-[fill] duration-500 dark:fill-[#3A2C7A]" />
          {/* The ground with a ger that has its light on at night, and one that stands in the sun by day */}
          <path d="M0 24 Q14 21.5 27 24 T52 23.5 V28 H0 Z M7.5 25.5 Q8 21.4 13 20.5 Q18 21.4 18.5 25.5 Z" className="fill-[#1D3F78] transition-[fill] duration-500 dark:fill-[#120D2C]" />
          <rect x="12" y="22.8" width="2" height="2.7" rx=".6" fill="#FFD37A" className="opacity-0 transition-opacity duration-300 dark:opacity-100 dark:delay-500" />
          <g className="transition-opacity duration-300 dark:opacity-0">
            <path d="M33 25.5 Q33.5 21.4 38.5 20.5 Q43.5 21.4 44 25.5 Z" fill="#fff" />
            <rect x="37.5" y="22.8" width="2" height="2.7" rx=".6" fill="#FF7A3D" />
          </g>
        </svg>
        <span className={`${KNOB} overflow-hidden bg-[radial-gradient(circle_at_35%_30%,#FFF6C9,#FFD23D_55%,#FFAE2B)] shadow-[0_1px_3px_rgba(0,0,0,0.35)]`}>
          <span className="absolute inset-0 translate-x-full rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFFDF2,#F4EFD8_50%,#CBC3A6)] transition-[translate] duration-500 dark:translate-x-0">
            <span className="absolute left-2.5 top-[0.2rem] h-1.5 w-1.5 rounded-full bg-[#CFC7AB]" />
            <span className="absolute left-[0.2rem] top-[0.4rem] h-1 w-1 rounded-full bg-[#D5CDB2]" />
            <span className="absolute left-[0.45rem] top-3 h-[0.2rem] w-[0.2rem] rounded-full bg-[#CFC7AB]" />
          </span>
        </span>
        <span className="absolute inset-0 rounded-full shadow-[inset_0_1px_3px_rgba(0,0,0,0.35),inset_0_0_0_1px_rgba(255,255,255,0.14)]" />
      </span>
    </button>
  );
}
