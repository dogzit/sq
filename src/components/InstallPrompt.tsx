"use client";

import { useState, useEffect } from "react";
import { Download, ExternalLink } from "lucide-react";
import BottomPrompt from "@/components/BottomPrompt";
import InstallGuide from "@/components/InstallGuide";
import { chromeLink, isStandalone, useBrowser } from "@/lib/device";
import { isSnoozed, snooze } from "@/lib/snooze";
import { useWide } from "@/lib/use-wide";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const LATER = "pwa-install-dismissed";

/** Offers the app on the home screen: with one tap in Chrome, with a short guide on an iPhone. */
export default function InstallPrompt() {
  const browser = useBrowser();
  const computer = useWide() && !browser;
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if (isStandalone() || isSnoozed(LATER)) return;
    if (browser) {
      // Not in the first seconds, when people look around
      const t = setTimeout(() => setShow(true), 3500);
      return () => clearTimeout(t);
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [browser]);

  async function handleInstall() {
    if (browser === "in-app-android") {
      window.location.href = chromeLink(window.location.href);
      return;
    }
    if (browser) {
      // Whoever opened the guide knows the way. Asking again tomorrow would only annoy.
      snooze(LATER);
      setShow(false);
      setGuide(true);
      return;
    }
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShow(false);
  }

  function dismiss() {
    snooze(LATER);
    setShow(false);
  }

  const inApp = browser === "in-app-ios" || browser === "in-app-android";
  return (
    <>
      <BottomPrompt
        open={show}
        icon={inApp ? <ExternalLink size={24} aria-hidden="true" /> : <Download size={24} aria-hidden="true" />}
        title={inApp ? (browser === "in-app-ios" ? "Safari-аар нээгээрэй" : "Chrome-оор нээгээрэй") : computer ? "Компьютертоо суулгах уу?" : "Утсандаа суулгах уу?"}
        text={
          inApp
            ? "Чи өөр апп дотор байна. Энд мэдэгдэл ирэхгүй, нэвтрэлт чинь үлдэхгүй байж магадгүй."
            : browser === "ios"
              ? "Дэлгэц дээрээс шууд нээгдэж, мэдэгдэл ирдэг болно. 20 секунд."
              : computer
                ? "Хөтчөөс тусдаа, өөрийн цонхоор нээгдэнэ. Утсан дээрээ ч бас суулгаж болно."
                : "Дэлгэц дээрээс шууд нээгдэнэ. Дэлгүүрээс татах шаардлагагүй."
        }
        action={browser === "in-app-android" ? "Нээх" : browser ? "Яаж?" : "Суулгах"}
        onAction={handleInstall}
        onLater={dismiss}
      />
      <InstallGuide open={guide} onClose={() => setGuide(false)} browser={browser} />
    </>
  );
}
