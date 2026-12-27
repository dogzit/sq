"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import AuthScreen, { Field } from "@/components/auth/AuthScreen";
import ConsentFields, { EMPTY_CONSENT, type ConsentForm } from "@/components/auth/ConsentFields";
import GoogleButton from "@/components/auth/GoogleButton";
import OpenInBrowser from "@/components/auth/OpenInBrowser";
import { pageAfterLogin } from "@/lib/after-login";
import { joinQuery } from "@/lib/invite-rules";
import { useInviteMark, useJoinCode } from "@/lib/join-code";

const CAME_FROM = { google: "Google-ээс", salyut: "Salyut-аас" };

/** `person` came from Google or Salyut: the email is known and proven, so nobody types it and nobody needs a password. */
export default function RegisterForm({ google, person }: { google: boolean; person?: { email: string; name: string; from: keyof typeof CAME_FROM } }) {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", username: "", displayName: person?.name ?? "", password: "" });
  const [consent, setConsent] = useState<ConsentForm>(EMPTY_CONSENT);
  const [loading, setLoading] = useState(false);
  const join = useJoinCode();
  const by = useInviteMark();

  function update(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(person ? `/api/auth/${person.from}/register` : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, ...consent, guardianEmail: consent.guardianEmail || undefined, joinCode: join || undefined, by: by || undefined }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Бүртгэл амжилтгүй боллоо");
        return;
      }

      if (data.needsVerification) {
        toast.success("Баталгаажуулах код илгээлээ!");
        router.push(`/verify?email=${encodeURIComponent(data.email)}`);
        return;
      }

      toast.success("Бүртгэл амжилттай үүслээ!");
      router.push(data.lobbyId ? `/lobbies/${data.lobbyId}` : join ? `/join/${join}` : pageAfterLogin());
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen
      title="Тоглогчоо үүсгэ"
      lead={join ? "Нэг минут. Дараа нь багтаа шууд орно." : "Нэг минут. Дараа нь найзуудаа дуудна."}
      footer={
        <>
          Бүртгэлтэй юу?{" "}
          <Link href={`/login${joinQuery(join, by)}`} className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">Нэвтрэх</Link>
        </>
      }
    >
      {/* From Salyut this came one page earlier: another browser would not have the cookie with the email */}
      {person?.from !== "salyut" && <OpenInBrowser />}
      <GoogleButton on={google} join={join} by={by} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Чамайг юу гэж дууддаг вэ?" value={form.displayName} onChange={(e) => update("displayName", e.target.value)} required autoComplete="nickname" placeholder="Тэмүүлэн" />
        <Field label="Хэрэглэгчийн нэр" value={form.username} onChange={(e) => update("username", e.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="temuulen_07" hint="Латин үсэг, тоо, доогуур зураас. Найзууд чинь үүгээр олно." />
        {person ? (
          <div>
            <p className="text-sm font-semibold">Имэйл</p>
            <p className="mt-1 break-words text-base">{person.email}</p>
            <p className="mt-1 text-[13px] text-[#A09AB8]">{CAME_FROM[person.from]} ирсэн. Бусад тоглогч харахгүй.</p>
          </div>
        ) : (
          <>
            <Field label="Имэйл" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required autoComplete="email" placeholder="ner@email.com" />
            <Field label="Нууц үг" type="password" value={form.password} onChange={(e) => update("password", e.target.value)} required minLength={6} autoComplete="new-password" hint="Хамгийн багадаа 6 тэмдэгт" />
          </>
        )}
        <ConsentFields value={consent} onChange={setConsent} />
        <button type="submit" disabled={loading} className="btn-game w-full !py-4 text-base">
          {loading ? "Үүсгэж байна..." : "Тоглож эхлэх"}
        </button>
      </form>
    </AuthScreen>
  );
}
