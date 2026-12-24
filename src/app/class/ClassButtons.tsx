"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Send } from "lucide-react";
import { shareClassPage } from "@/components/classroom/share";
import { goAfterLogin } from "@/lib/after-login";

const FORM = "/lobbies?new=class";

/** Opens the form for a class. A visitor signs up first and then lands on that form. */
export function StartClass({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  function start() {
    if (!signedIn) goAfterLogin(FORM);
    router.push(signedIn ? FORM : "/register");
  }
  return (
    <button onClick={start} className="btn-game inline-flex items-center gap-2 !px-6 !py-4 text-base">
      Ангиа үүсгэх <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />
    </button>
  );
}

export function TellTeacher() {
  return (
    <button onClick={shareClassPage} className="btn-game-outline inline-flex items-center gap-2 !px-5">
      <Send size={18} aria-hidden="true" /> Багшдаа явуулах
    </button>
  );
}
