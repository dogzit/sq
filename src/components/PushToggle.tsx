"use client";

import { useEffect, useState } from "react";
import { AlarmClock, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import InstallGuide from "@/components/InstallGuide";
import { useBrowser } from "@/lib/device";
import {
  currentSubscription,
  notificationPermission,
  pushSupported,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push-client";
import { ApiError, fetchJson, useUser } from "@/lib/swr";

type State = "loading" | "unsupported" | "denied" | "off" | "on";

function Switch({ on, busy, label, onClick }: { on: boolean; busy: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`relative h-8 w-14 flex-shrink-0 rounded-full transition-colors before:absolute before:-inset-2 before:content-[''] disabled:opacity-50 ${on ? "bg-volt" : "bg-secondary ring-1 ring-inset ring-border"}`}
    >
      <span className={`absolute left-1 top-1 h-6 w-6 rounded-full transition-transform ${on ? "translate-x-6 bg-ink" : "bg-muted-foreground"}`} />
    </button>
  );
}

export default function PushToggle() {
  const { user, mutate } = useUser();
  const browser = useBrowser();
  const [guide, setGuide] = useState(false);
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

  async function setReminders(on: boolean) {
    setBusy(true);
    try {
      await fetchJson("/api/push/reminders", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) });
      await mutate();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;

  if (state === "unsupported") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground">{browser ? "Энд утасны мэдэгдэл ирэхгүй." : "Энэ хөтөч утасны мэдэгдэл дэмждэггүй."}</p>
        {browser && <button onClick={() => setGuide(true)} className="min-h-11 text-sm font-bold text-volt">Яаж асаах вэ?</button>}
        <InstallGuide open={guide} onClose={() => setGuide(false)} browser={browser} />
      </div>
    );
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
    <div className="space-y-4">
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
        <Switch on={on} busy={busy} label="Утасны мэдэгдэл" onClick={toggle} />
      </div>
      {on && user && (
        <div className="flex items-center gap-3">
          <AlarmClock size={22} className={`flex-shrink-0 ${user.reminders ? "text-volt" : "text-muted-foreground"}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Өглөө, оройн сануулга</div>
            <p className="text-sm leading-snug text-muted-foreground">Өглөө нэг quest. Орой зөвхөн streak чинь тасрах гэж байвал.</p>
          </div>
          <Switch on={user.reminders} busy={busy} label="Өглөө, оройн сануулга" onClick={() => setReminders(!user.reminders)} />
        </div>
      )}
    </div>
  );
}
