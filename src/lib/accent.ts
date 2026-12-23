import { isAccent, type Accent } from "@/lib/plans";

export function currentAccent(): Accent {
  try {
    const a = localStorage.getItem("accent");
    return isAccent(a) ? a : "lime";
  } catch {
    return "lime";
  }
}

/** Colour of the whole app on this device. The head script in layout.tsx sets it before the first paint. */
export function setAccent(accent: Accent) {
  if (accent === "lime") {
    delete document.documentElement.dataset.accent;
    localStorage.removeItem("accent");
  } else {
    document.documentElement.dataset.accent = accent;
    localStorage.setItem("accent", accent);
  }
}
