"use client";

import { useHoliday } from "@/lib/holiday-dress";

/** Snow on the upper edge of the thing that it stands in. It gets higher while nobody moves the page, see .snow-bank. */
export function SnowBank() {
  if (useHoliday()?.id !== "newyear") return null;
  return (
    <svg viewBox="0 0 400 16" preserveAspectRatio="none" className="snow-bank pointer-events-none absolute inset-x-0 bottom-full h-4 w-full print:hidden [:root:not(.dark)_&]:drop-shadow-[0_-1px_2px_rgba(52,96,160,.5)]" aria-hidden="true">
      <path d="M0 16V7C18 3 40 2 62 6C84 10 100 5 124 4C150 3 166 9 194 9C222 9 236 3 262 3C290 3 304 10 330 9C354 8 376 2 400 5V16Z" fill="#fff" />
      <path d="M0 16V12C40 9 70 13 110 11C150 9 180 14 220 12C260 10 300 14 340 12C366 11 384 10 400 12V16Z" fill="#CFE0F6" />
    </svg>
  );
}

/** Snow that lies on a button and hangs over its edge */
export function SnowCap() {
  if (useHoliday()?.id !== "newyear") return null;
  return (
    <svg viewBox="0 0 60 18" className="pointer-events-none absolute inset-x-0 -top-1.5 w-full animate-in fade-in zoom-in-90 duration-700 [:root:not(.dark)_&]:drop-shadow-[0_0_1.5px_rgba(52,96,160,.6)]" aria-hidden="true">
      <path d="M4 10C5 3 14 1 22 3C28 0 38 0 43 3C50 2 56 5 56 10C56 14 51 15 49 12C47 17 41 17 39 12C36 16 30 15 28 12C25 17 18 17 16 12C13 16 4 16 4 10Z" fill="#fff" />
      <path d="M4 10C4 16 13 16 16 12C18 17 25 17 28 12C30 15 36 16 39 12C41 17 47 17 49 12C51 15 56 14 56 10C54 12 51 11 49 9C46 13 41 12 39 9C36 12 31 12 28 9C25 13 18 13 16 9C13 12 6 13 4 10Z" fill="#C6DAF3" />
    </svg>
  );
}
