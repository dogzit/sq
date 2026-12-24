"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ApiError, fetchJson } from "@/lib/swr";

export default function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    try {
      const d = await fetchJson("/api/lobbies/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      if (d.waiting) {
        toast.info("Эхлээд дараагийн алхмаа хий. Дараа нь багтаа шууд орно");
        router.push("/dashboard");
        return;
      }
      toast.success("Багтаа нэгдлээ!");
      router.push(`/lobbies/${d.lobby.id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
      setBusy(false);
    }
  }

  return (
    <button onClick={join} disabled={busy} className="btn-game w-full !py-4 text-base">
      {busy ? "Нэгдэж байна..." : "Нэгдэх"}
    </button>
  );
}
