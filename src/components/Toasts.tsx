"use client";

import { useEffect } from "react";
import { toast, Toaster } from "sonner";
import { useTheme } from "@/components/ThemeProvider";
import { isOffline } from "@/lib/report-error";

/** Short messages in the app's own surface colour, dark or light with the theme. */
export default function Toasts() {
  const { theme } = useTheme();

  // A button whose request failed must not look dead. Whatever nobody else has caught is said here, once.
  useEffect(() => {
    const lost = ({ reason }: PromiseRejectionEvent) => {
      if (isOffline(reason)) toast.error("Интернэт алга байна. Дахин оролдоно уу", { id: "lost" });
      // An answer that is no JSON: the server fell over before the app could speak
      else if (reason instanceof SyntaxError) toast.error("Сервер хариулсангүй. Жаахан дараа дахин оролдоно уу", { id: "lost" });
    };
    window.addEventListener("unhandledrejection", lost);
    return () => window.removeEventListener("unhandledrejection", lost);
  }, []);

  return (
    <Toaster
      theme={theme}
      position="top-center"
      offset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      toastOptions={{
        actionButtonStyle: { height: "2.25rem", padding: "0 0.875rem", borderRadius: "0.75rem", background: "var(--volt)", color: "var(--ink)", fontSize: "0.875rem", fontWeight: 700 },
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
