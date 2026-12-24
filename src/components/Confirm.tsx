"use client";

import { useEffect, useState } from "react";
import Sheet from "@/components/Sheet";

interface Question {
  title: string;
  text?: string;
  /** Label of the button that does it */
  yes: string;
  /** Pink instead of lime, for things that are gone afterwards */
  danger?: boolean;
}
type Asked = Question & { answer: (yes: boolean) => void };

let show: ((q: Asked) => void) | null = null;

/** Ask before something that is hard to take back. True only when the person pressed the button. */
export function askConfirm(question: Question): Promise<boolean> {
  return new Promise((answer) => {
    if (show) show({ ...question, answer });
    else answer(window.confirm(question.title));
  });
}

/** Shows the questions of askConfirm(). Mounted once in the app shell. */
export default function ConfirmHost() {
  const [asked, setAsked] = useState<Asked | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    show = (q) => {
      setAsked(q);
      setOpen(true);
    };
    return () => {
      show = null;
    };
  }, []);

  function close(yes: boolean) {
    setOpen(false);
    asked?.answer(yes);
  }

  return (
    <Sheet open={open} onClose={() => close(false)} title={asked?.title ?? ""}>
      {asked?.text && <p className="leading-relaxed text-muted-foreground">{asked.text}</p>}
      <div className="mt-5 flex gap-3">
        <button onClick={() => close(false)} className="btn-game-outline flex-1">Болих</button>
        <button onClick={() => close(true)} className={`btn-game flex-1 ${asked?.danger ? "btn-pink" : ""}`}>{asked?.yes}</button>
      </div>
    </Sheet>
  );
}
