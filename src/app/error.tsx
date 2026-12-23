"use client";

import BossMessage from "@/components/BossMessage";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <BossMessage boss="PING" title="Энэ удаад босс цохилоо" text="Хуудас ачаалахад алдаа гарлаа. Чиний XP, зураг хэвээрээ байгаа.">
      <button onClick={reset} className="btn-game w-full !py-4 text-base">Дахин оролдох</button>
      {/* A full load, in case the running app is the problem */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/dashboard" className="flex min-h-11 items-center justify-center font-semibold">Нүүр хуудас</a>
    </BossMessage>
  );
}
