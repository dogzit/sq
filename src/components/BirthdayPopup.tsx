"use client";

import { useEffect, useRef, useState } from "react";
import { CakeSlice, Coins } from "lucide-react";
import Sheet from "@/components/Sheet";
import { isBirthdayOn, mongoliaDateKey } from "@/lib/mongolia-time";
import { useUser } from "@/lib/swr";

const BIRTHDAY_COINS = 100;

function getBirthdayKey(userId: string, day: string): string {
  return `bday_shown_${userId}_${day}`;
}

function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  import("canvas-confetti").then(({ default: confetti }) => {
    const end = Date.now() + 3500;
    const colors = ["#C8FF3D", "#FF4D9A", "#FFC83D", "#3DD6FF"];

    const frame = () => {
      confetti({
        particleCount: 6,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 6,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors,
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  });
}

export default function BirthdayPopup() {
  const { user, isLoading, mutate } = useUser();
  const [visible, setVisible] = useState(false);
  const claiming = useRef(false);

  useEffect(() => {
    if (isLoading || !user?.isProfileComplete || !user?.birthDate) return;
    const today = mongoliaDateKey();
    if (!isBirthdayOn(new Date(user.birthDate), today)) return;

    const key = getBirthdayKey(user.id, today);
    if (localStorage.getItem(key) || claiming.current) return;
    claiming.current = true;

    // Show the gift only after the server paid it. A failed call can be retried on the next visit.
    fetch("/api/user/birthday-reward", { method: "POST" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = await r.json();
        localStorage.setItem(key, "1");
        if (!d.granted) return;
        setVisible(true);
        celebrate();
        mutate();
      })
      .catch(() => {
        claiming.current = false;
      });
  }, [isLoading, user, mutate]);

  return (
    <Sheet open={visible} onClose={() => setVisible(false)} title="Өнөөдөр чиний өдөр">
      <div className="pb-1 text-center">
        <CakeSlice size={96} strokeWidth={1.5} className="mx-auto text-neon-pink animate-in zoom-in-50 duration-500" aria-hidden="true" />
        <p className="mt-4 font-display text-3xl font-black leading-tight">Төрсөн өдрийн мэнд, {user?.displayName ?? "баатар"}!</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-neon-gold px-5 py-3 font-display text-2xl font-black text-[#241800] tnum">
          <Coins size={26} aria-hidden="true" /> {BIRTHDAY_COINS}
        </p>
        <button onClick={() => setVisible(false)} className="btn-game mt-6 w-full !py-4 text-base">Баярлалаа!</button>
      </div>
    </Sheet>
  );
}
