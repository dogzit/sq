"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import BottomPrompt from "@/components/BottomPrompt";
import { isSnoozed, snooze } from "@/lib/snooze";
import {
  currentSubscription,
  notificationPermission,
  pushSupported,
  subscribeToPush,
} from "@/lib/push-client";

const DISMISSED_KEY = "push:prompt:dismissed";

/**
 * Slide-up prompt asking the user to enable push notifications.
 * Hidden if user has already granted or blocked, and for a week
 * after a click on "Дараа".
 */
export default function PushPermissionPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!pushSupported()) return;
      const perm = notificationPermission();
      if (perm !== "default") return; // granted/denied — nothing to do
      if (isSnoozed(DISMISSED_KEY)) return;

      // If a subscription already exists (somehow) skip prompting
      const sub = await currentSubscription();
      if (sub) return;

      // Small delay so it doesn't appear during page transition
      const t = setTimeout(() => {
        // One question at a time: the install prompt comes first
        if (!document.querySelector("[data-bottom-prompt]")) setVisible(true);
      }, 4000);
      return () => clearTimeout(t);
    })();
  }, []);

  function dismiss() {
    snooze(DISMISSED_KEY);
    setVisible(false);
  }

  async function enable() {
    setBusy(true);
    try {
      const res = await subscribeToPush();
      if (res.ok) {
        toast.success("Мэдэгдэл асаалттай");
        setVisible(false);
      } else {
        toast.error(res.message);
        // Hide only if there's nothing the user can do right now
        if (res.reason === "unsupported" || res.reason === "ios-needs-install") {
          setVisible(false);
        }
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomPrompt
      open={visible}
      icon={<BellRing size={24} aria-hidden="true" />}
      title="Найзуудаа дуудахад чинь сонсох уу?"
      text="Зураг чинь батлагдах, босс унах, хэн нэгэн дуудахад утсанд чинь ирнэ. Өглөө нэг quest сануулна."
      action="Асаах"
      busy={busy}
      onAction={enable}
      onLater={dismiss}
    />
  );
}
