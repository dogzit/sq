"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import InstallGuide from "@/components/InstallGuide";
import { chromeLink, useBrowser } from "@/lib/device";

/** Shown on the sign-in pages inside Messenger, Instagram and the like, before somebody types everything twice. */
export default function OpenInBrowser() {
  const browser = useBrowser();
  const [guide, setGuide] = useState(false);
  if (browser !== "in-app-ios" && browser !== "in-app-android") return null;
  const look = "mt-3 inline-flex min-h-11 items-center gap-2 font-bold text-[#C8FF3D]";
  return (
    <div className="mb-5 rounded-2xl bg-[#221F33] px-4 pb-1 pt-4 text-[15px] leading-snug">
      <p>Чи өөр апп дотор нээсэн байна. {browser === "in-app-ios" ? "Safari-аар" : "Chrome-оор"} нээвэл нэвтрэлт чинь хадгалагдаж, мэдэгдэл ирнэ.</p>
      {browser === "in-app-android" ? (
        <a href={chromeLink(window.location.href)} className={look}><ExternalLink size={18} aria-hidden="true" /> Chrome-оор нээх</a>
      ) : (
        <button type="button" onClick={() => setGuide(true)} className={look}><ExternalLink size={18} aria-hidden="true" /> Яаж нээх вэ?</button>
      )}
      <InstallGuide open={guide} onClose={() => setGuide(false)} browser={browser} />
    </div>
  );
}
