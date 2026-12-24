"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import AuthScreen, { Field } from "@/components/auth/AuthScreen";
import GoogleButton from "@/components/auth/GoogleButton";
import OpenInBrowser from "@/components/auth/OpenInBrowser";
import { pageAfterLogin } from "@/lib/after-login";
import { joinQuery } from "@/lib/invite-rules";
import { useInviteMark, useJoinCode } from "@/lib/join-code";

/** Why Google sent somebody back without a sign-in */
const GOOGLE_SAYS: Record<string, string> = {
  again: "Google-ээр нэвтэрч чадсангүй. Дахин оролдоорой.",
  other: "Энэ Google хаягийн эзнийг бид шалгаж чадахгүй байна. Доор имэйлээрээ нэвтэрнэ үү, эсвэл шинээр бүртгүүлээрэй.",
};
const never = () => () => {};
const useGoogleReason = () => useSyncExternalStore(never, () => GOOGLE_SAYS[new URLSearchParams(window.location.search).get("google") ?? ""] ?? "", () => "");

export default function LoginForm({ google }: { google: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const join = useJoinCode();
  const by = useInviteMark();
  const reason = useGoogleReason();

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
        router.push(`/verify?email=${encodeURIComponent(data.email)}${join && `&join=${join}`}`);
        return;
      }

      toast.success("Тавтай морил!");
      router.push(join ? `/join/${join}` : pageAfterLogin());
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen
      title="Буцаад ирсэн үү?"
      lead="Босс чамайг хүлээж байна."
      footer={
        <>
          Бүртгэлгүй юу?{" "}
          <Link href={`/register${joinQuery(join, by)}`} className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">Бүртгүүлэх</Link>
        </>
      }
    >
      <OpenInBrowser />
      {reason && <p role="alert" className="mb-4 rounded-xl bg-[#FF7AB2] px-4 py-3 font-semibold text-[#2B0716]">{reason}</p>}
      <GoogleButton on={google} join={join} by={by} />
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
