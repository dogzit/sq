"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import AuthScreen, { CodeInput } from "@/components/auth/AuthScreen";
import { pageAfterLogin } from "@/lib/after-login";
import { useJoinCode } from "@/lib/join-code";

export default function VerifyPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const join = useJoinCode();

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (!email) router.replace("/login");
  }, [email, router]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  function handleChange(next: string) {
    setCode(next);
    // Auto-submit when all 6 digits entered
    if (next.length === 6) handleVerify(next);
  }

  async function handleVerify(codeStr?: string) {
    const finalCode = codeStr || code;
    if (finalCode.length !== 6) {
      toast.error("6 оронтой код оруулна уу");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: finalCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Код буруу байна");
        setCode("");
        return;
      }

      toast.success("Баталгаажлаа!");
      router.push(data.lobbyId ? `/lobbies/${data.lobbyId}` : join ? `/join/${join}` : pageAfterLogin());
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (countdown > 0) return;
    setResending(true);

    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        toast.error((await res.json().catch(() => null))?.error ?? "Илгээж чадсангүй");
        return;
      }
      toast.success("Шинэ код илгээлээ!");
      setCountdown(60);
      setCode("");
    } catch {
      toast.error("Илгээж чадсангүй");
    } finally {
      setResending(false);
    }
  }

  if (!email) return null;

  return (
    <AuthScreen
      title="Кодоо оруул"
      lead={<><span className="font-semibold text-white">{email}</span> руу 6 оронтой код явуулсан. Ирээгүй бол spam хавтсаа шалгаарай.</>}
      footer={
        <button onClick={handleResend} disabled={resending || countdown > 0} className="min-h-11 font-bold text-[#C8FF3D] disabled:text-white/75">
          {countdown > 0 ? `Дахин илгээх (${countdown}с)` : resending ? "Илгээж байна..." : "Код дахин илгээх"}
        </button>
      }
    >
      <CodeInput value={code} onChange={handleChange} disabled={loading} />
      <button onClick={() => handleVerify()} disabled={loading || code.length < 6} className="btn-game mt-5 w-full !py-4 text-base">
        {loading ? "Шалгаж байна..." : "Баталгаажуулах"}
      </button>
    </AuthScreen>
  );
}
