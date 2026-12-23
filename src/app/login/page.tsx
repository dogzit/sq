"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import AuthScreen, { Field } from "@/components/auth/AuthScreen";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Нэвтрэх боломжгүй байна");
        return;
      }

      if (data.needsVerification) {
        toast.info("Email баталгаажуулах код илгээлээ");
        router.push(`/verify?email=${encodeURIComponent(data.email)}`);
        return;
      }

      toast.success("Тавтай морил!");
      router.push("/dashboard");
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen
      title="Буцаад ирсэн үү?"
      lead="Boss чамайг хүлээж байна."
      footer={
        <>
          Бүртгэлгүй юу?{" "}
          <Link href="/register" className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">Бүртгүүлэх</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Имэйл" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="ner@email.com" />
        <Field label="Нууц үг" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        <button type="submit" disabled={loading} className="btn-game w-full !py-4 text-base">
          {loading ? "Нэвтэрч байна..." : "Нэвтрэх"}
        </button>
        <Link href="/forgot-password" className="flex min-h-11 items-center justify-center text-sm font-semibold text-[#C9C4DC]">
          Нууц үгээ мартсан?
        </Link>
      </form>
    </AuthScreen>
  );
}
