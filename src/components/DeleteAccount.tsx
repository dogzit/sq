"use client";

import { useState } from "react";
import { toast } from "sonner";
import Sheet from "@/components/Sheet";

/** Asks for the password, then deletes the account for good. */
export default function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error ?? "Устгаж чадсангүй");
      toast.success("Бүртгэл чинь устлаа. Баяртай!");
      // A full load, so nothing of the old session stays in memory
      window.location.href = "/";
    } catch {
      setError("Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">
        Бүртгэл устгах
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Бүртгэлээ бүрмөсөн устгах уу?">
        <p className="leading-relaxed text-muted-foreground">Профайл, XP, coin, зураг, quest, чат бүгд одоо шууд устна. Буцааж авах боломжгүй.</p>
        <form onSubmit={submit} className="mt-4">
          <label className="block font-semibold">
            Нууц үг
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error}
              className="mt-2 h-12 w-full rounded-xl border border-border bg-secondary px-4 text-base font-normal outline-none focus:border-volt"
            />
          </label>
          {error && <p className="mt-2 font-medium text-neon-red" role="alert">{error}</p>}
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setOpen(false)} className="btn-game flex-1">Үлдэх</button>
            <button type="submit" disabled={busy || !password} className="btn-game-outline flex-1 !text-neon-red">{busy ? "Устгаж байна..." : "Устгах"}</button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
