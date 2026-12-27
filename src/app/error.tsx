"use client";

import { useEffect } from "react";
import BossMessage from "@/components/BossMessage";
import { reportError } from "@/lib/report-error";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // One with a digest broke on the server, which has told it already
  useEffect(() => {
    if (!error.digest) reportError(window.location.pathname, error);
  }, [error]);

  return (
    <BossMessage boss="PING" title="Энэ удаад босс цохилоо" text="Хуудас ачаалахад алдаа гарлаа. Чиний XP, зураг хэвээрээ байгаа.">
      <button onClick={reset} className="btn-game w-full !py-4 text-base">Дахин оролдох</button>
      {/* A full load, in case the running app is the problem */}
      <a href="/dashboard" className="flex min-h-11 items-center justify-center font-semibold">Нүүр хуудас</a>
    </BossMessage>
  );
}
