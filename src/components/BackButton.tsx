"use client";

import { ArrowLeft } from "lucide-react";
import { useBack } from "@/lib/way-back";

/** The arrow at the top left. An installed app has no other way back on a phone. */
export default function BackButton({ label = "Буцах", className = "" }: { label?: string; className?: string }) {
  const back = useBack();
  return (
    <button onClick={back} aria-label={label} className={`press -ml-3 flex h-11 w-11 flex-shrink-0 items-center justify-center ${className}`}>
      <ArrowLeft size={22} aria-hidden="true" />
    </button>
  );
}
