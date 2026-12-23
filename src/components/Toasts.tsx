"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/components/ThemeProvider";

/** Short messages in the app's own surface colour, dark or light with the theme. */
export default function Toasts() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-center"
      offset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      toastOptions={{
        style: {
          borderRadius: "1rem",
          padding: "0.875rem 1rem",
          fontFamily: "var(--font-onest)",
          fontSize: "0.9375rem",
          fontWeight: 600,
          background: "var(--card)",
          color: "var(--foreground)",
          border: "1px solid var(--border)",
        },
        classNames: { success: "[&_[data-icon]]:text-volt", error: "[&_[data-icon]]:text-neon-pink" },
      }}
    />
  );
}
