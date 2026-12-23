"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import {
  currentSubscription,
  notificationPermission,
  pushSupported,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push-client";

type State = "loading" | "unsupported" | "denied" | "off" | "on";

export default function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    if (!pushSupported()) {
      setState("unsupported");
      return;
    }
    const perm = notificationPermission();
    if (perm === "denied") {
      setState("denied");
      return;
    }
    const sub = await currentSubscription();
    setState(sub ? "on" : "off");
  }

  useEffect(() => {
    refresh();
  }, []);

  async function toggle() {
    setBusy(true);
    try {
      if (state === "on") {
        await unsubscribeFromPush();
        toast.success("Push notification идэвхгүй боллоо");
      } else {
        const res = await subscribeToPush();
        if (res.ok) {
          toast.success("Push notification идэвхжлээ");
        } else {
          toast.error(res.message);
        }
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      if (!res.ok) {
        toast.error("Илгээж чадсангүй");
      } else {
        toast.success("Тест push илгээлээ");
      }
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;

  if (state === "unsupported") {
    return <p className="text-sm text-muted-foreground">Энэ хөтөч утасны мэдэгдэл дэмждэггүй.</p>;
  }

  if (state === "denied") {
    return (
      <p className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
        <BellOff size={20} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
        Утасны мэдэгдэл хаалттай. Хөтчийн тохиргооноос энэ сайтад зөвшөөрвөл найзын дуудлага, санал шууд ирнэ.
      </p>
    );
  }

  const on = state === "on";
  return (
    <div className="flex items-center gap-3">
      {on ? <BellRing size={22} className="flex-shrink-0 text-volt" aria-hidden="true" /> : <BellOff size={22} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Утасны мэдэгдэл</div>
        {on && (
          <button onClick={sendTest} disabled={busy} className="-my-2 py-2 text-sm text-muted-foreground underline underline-offset-4 disabled:opacity-50">
            Туршиж үзэх
          </button>
        )}
      </div>
      <button
        onClick={toggle}
        disabled={busy}
        role="switch"
        aria-checked={on}
        aria-label="Утасны мэдэгдэл"
        className={`relative h-8 w-14 flex-shrink-0 rounded-full transition-colors before:absolute before:-inset-2 before:content-[''] disabled:opacity-50 ${on ? "bg-volt" : "bg-secondary ring-1 ring-inset ring-border"}`}
      >
        <span className={`absolute left-1 top-1 h-6 w-6 rounded-full transition-transform ${on ? "translate-x-6 bg-ink" : "bg-muted-foreground"}`} />
      </button>
    </div>
  );
}
