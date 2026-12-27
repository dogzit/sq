"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import AuthScreen, { CodeInput, Field } from "@/components/auth/AuthScreen";

type Step = "email" | "code" | "password";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendCode() {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Код илгээж чадсангүй");
        return;
      }
      toast.success("Нууц үг сэргээх код илгээлээ");
      setStep("code");
      setCooldown(60);
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  function handleCode(next: string) {
    setCode(next);
    if (next.length === 6) setStep("password");
  }

  async function resetPassword() {
    if (newPassword !== confirmPassword) {
      toast.error("Нууц үг таарахгүй байна");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Нууц үг хамгийн багадаа 6 тэмдэгт");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          code,
          newPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Нууц үг солих амжилтгүй боллоо");
        if (data.error?.includes("Код")) {
          setStep("code");
          setCode("");
        }
        return;
      }

      toast.success("Нууц үг амжилттай солигдлоо!");
      router.push("/dashboard");
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    if (cooldown > 0) return;
    setCooldown(60);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        setCooldown(0);
        toast.error((await res.json().catch(() => null))?.error ?? "Илгээж чадсангүй");
        return;
      }
      toast.success("Код дахин илгээлээ");
    } catch {
      toast.error("Илгээж чадсангүй");
    }
  }

  const lead = {
    email: "Имэйлээ бич. Сэргээх код явуулна.",
    code: <><span className="font-semibold text-white">{email}</span> руу 6 оронтой код явуулсан.</>,
    password: "Шинэ нууц үгээ хоёр удаа бич.",
  }[step];

  return (
    <AuthScreen
      title={step === "password" ? "Шинэ нууц үг" : "Нууц үг сэргээх"}
      lead={lead}
      footer={<Link href="/login" className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">Нэвтрэх хуудас руу буцах</Link>}
    >
      {step === "email" && (
        <form onSubmit={(e) => { e.preventDefault(); sendCode(); }} className="space-y-4">
          <Field label="Имэйл" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="ner@email.com" />
          <button type="submit" disabled={loading || !email} className="btn-game w-full !py-4 text-base">{loading ? "Илгээж байна..." : "Код авах"}</button>
        </form>
      )}
      {step === "code" && (
        <>
          <CodeInput value={code} onChange={handleCode} />
          <button onClick={resendCode} disabled={cooldown > 0} className="mt-3 min-h-11 w-full text-sm font-bold text-[#C8FF3D] disabled:text-[#A09AB8]">
            {cooldown > 0 ? `Дахин илгээх (${cooldown}с)` : "Код дахин илгээх"}
          </button>
        </>
      )}
      {step === "password" && (
        <form onSubmit={(e) => { e.preventDefault(); resetPassword(); }} className="space-y-4">
          <Field label="Шинэ нууц үг" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} autoComplete="new-password" hint="Хамгийн багадаа 6 тэмдэгт" />
          <Field label="Дахин бич" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required autoComplete="new-password" />
          <button type="submit" disabled={loading || !newPassword || !confirmPassword} className="btn-game w-full !py-4 text-base">{loading ? "Хадгалж байна..." : "Нууц үг солих"}</button>
        </form>
      )}
    </AuthScreen>
  );
}
