"use client";

import { Copy, Ellipsis, ExternalLink, Share, SquarePlus, ToggleRight, type LucideIcon } from "lucide-react";
import { copyText } from "@/components/InviteSheet";
import Sheet from "@/components/Sheet";
import type { Browser } from "@/lib/device";

type Step = { icon: LucideIcon; text: React.ReactNode; note?: string };
const B = ({ children }: { children: React.ReactNode }) => <strong className="font-bold text-foreground">{children}</strong>;

// The words on the phone are English, because iPhones have no Mongolian menus
const IPHONE: Step[] = [
  { icon: Share, text: <><B>Share</B> товчийг дар.</>, note: "Харагдахгүй бол эхлээд доод талын ••• товчийг дараарай." },
  { icon: SquarePlus, text: <>Доош гүйлгээд <B>Add to Home Screen</B>-ийг сонго.</>, note: "Жагсаалтад алга бол View More дар." },
  { icon: ToggleRight, text: <><B>Open as Web App</B> асаалттай эсэхийг хараад <B>Add</B> дар.</> },
];
const IN_APP: Step[] = [
  { icon: Ellipsis, text: <>Дэлгэцийн буланд байгаа <B>•••</B> товчийг дар.</> },
  { icon: ExternalLink, text: <><B>Open in Safari</B> эсвэл <B>Open in external browser</B>-ийг сонго.</> },
];

/** How to put the app on an iPhone, or how to get out of the browser of Messenger and Instagram. */
export default function InstallGuide({ open, onClose, browser }: { open: boolean; onClose: () => void; browser: Browser }) {
  const inApp = browser === "in-app-ios" || browser === "in-app-android";
  return (
    <Sheet open={open} onClose={onClose} title={inApp ? "Жинхэнэ хөтчөөр нээх" : "iPhone дээр апп болгох"}>
      <ol className="space-y-5">
        {(inApp ? IN_APP : IPHONE).map(({ icon: Icon, text, note }, i) => (
          <li key={i} className="flex items-start gap-4">
            <span className="relative flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-secondary text-volt">
              <Icon size={24} aria-hidden="true" />
              <span className="absolute -left-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-volt font-display text-[13px] font-bold text-ink">{i + 1}</span>
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="leading-snug text-muted-foreground">{text}</p>
              {note && <p className="mt-1 text-sm leading-snug text-muted-foreground">{note}</p>}
            </div>
          </li>
        ))}
      </ol>
      {inApp ? (
        <button onClick={() => copyText(window.location.href, "Холбоос хуулагдлаа!")} className="btn-game-outline mt-6 inline-flex w-full items-center justify-center gap-2">
          <Copy size={18} aria-hidden="true" /> Холбоос хуулаад өөрөө нээх
        </button>
      ) : (
        <p className="mt-6 rounded-2xl bg-secondary p-4 text-sm leading-relaxed">
          Дараа нь нүүр дэлгэц дээрх SIDEQUEST-ийг нээгээд нэг удаа нэвтэрнэ. Мэдэгдлийг тэндээс асаана: iPhone зөвхөн суулгасан аппад мэдэгдэл явуулдаг.
        </p>
      )}
    </Sheet>
  );
}
