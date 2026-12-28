"use client";

import { useEffect, useState } from "react";
import { mutate } from "swr";
import { toast } from "sonner";
import AuthScreen, { Field } from "@/components/auth/AuthScreen";
import ConsentFields, { EMPTY_CONSENT, type ConsentForm } from "@/components/auth/ConsentFields";
import WhileYouWait from "@/components/auth/WhileYouWait";
import DeleteAccount from "@/components/DeleteAccount";
import { CONTACT_EMAIL, type Need } from "@/lib/legal";
import { ApiError, fetchJson, useUser } from "@/lib/swr";

const send = (body: object) =>
  fetchJson("/api/auth/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agree: true, ...body }) });
const reasonOf = (e: unknown) => (e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");
/** Every request before the answer was refused, so all of them start again. */
const refreshAll = () => mutate(() => true);

/** Shows the app, or the one thing that is still missing: the terms, a parent's answer, or an open account. */
export default function ConsentGate({ children }: { children: React.ReactNode }) {
  const { user, isError } = useUser();
  const need = user?.need as Need | undefined;
  // The cookie still looks good but the account is gone or the password was changed somewhere else
  const signedOut = isError instanceof ApiError && isError.status === 401;
  useEffect(() => {
    if (signedOut) leave();
  }, [signedOut]);
  if (!need) return children;
  if (need === "terms") return <Terms birthDate={user.birthDate} askParent={!user.isAdmin && !user.guardian} />;
  if (need === "guardian") return <Waiting status={user.guardian?.status ?? null} email={user.guardian?.email ?? ""} />;
  return (
    <AuthScreen welcome={false} title="Бүртгэл чинь түр хаагдсан" lead="Бусад тоглогчийн гомдлыг админ шалгаад ийм шийдвэр гаргасан." footer={<SignOut />}>
      <p className="leading-relaxed text-[#C9C4DC]">
        {CONTACT_EMAIL ? <>Андуурсан гэж бодож байвал <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-white underline underline-offset-4">{CONTACT_EMAIL}</a> хаягаар бичээрэй.</> : "Андуурсан гэж бодож байвал админд хэлээрэй."}
      </p>
      <DeleteAccount />
    </AuthScreen>
  );
}

function Terms({ birthDate, askParent }: { birthDate: string | null; askParent: boolean }) {
  const hasBirthDate = !!birthDate;
  const [form, setForm] = useState<ConsentForm>({ ...EMPTY_CONSENT, birthDate: birthDate?.slice(0, 10) ?? "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await send({ birthDate: hasBirthDate ? undefined : form.birthDate, guardianEmail: form.guardianEmail || undefined });
      await refreshAll();
    } catch (err) {
      toast.error(reasonOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="Үргэлжлүүлэхийн өмнө" lead="Бид дүрмээ шинэчиллээ. Уншаад зөвшөөрвөл үргэлжлүүлж болно." footer={<SignOut />}>
      <form onSubmit={submit} className="space-y-4">
        <ConsentFields value={form} onChange={setForm} askBirthDate={!hasBirthDate} askParent={askParent} />
        <button type="submit" disabled={busy} className="btn-game w-full !py-4 text-base">{busy ? "Түр хүлээ..." : "Үргэлжлүүлэх"}</button>
      </form>
      <DeleteAccount />
    </AuthScreen>
  );
}

function Waiting({ status, email }: { status: "PENDING" | "REFUSED" | null; email: string }) {
  const { mutate: refresh } = useUser();
  const [address, setAddress] = useState(email);
  const [busy, setBusy] = useState(false);

  // The parent may answer while this page is open
  useEffect(() => {
    const look = () => document.visibilityState === "visible" && refresh();
    const t = setInterval(look, 20_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", look);
    };
  }, [refresh]);

  async function again(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await send({ guardianEmail: address });
      toast.success("Захидал явлаа");
      await refresh();
    } catch (err) {
      toast.error(reasonOf(err));
    } finally {
      setBusy(false);
    }
  }

  if (status === "REFUSED") {
    return (
      <AuthScreen welcome={false} title="Эцэг эх чинь зөвшөөрөөгүй" lead="Тиймээс SIDEQUEST-ийг одоогоор ашиглах боломжгүй." footer={<SignOut />}>
        <p className="leading-relaxed text-[#C9C4DC]">Хамт сууж ярилцаад үзээрэй. Бодлоо өөрчилбөл <strong className="text-white">{email}</strong> хаягт очсон захидлаас хариугаа сольж болно.</p>
        <DeleteAccount />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Эцэг эхийн хариу хүлээж байна"
      lead={email ? <><strong className="text-white">{email}</strong> хаягт захидал явуулсан. Зөвшөөрмөгц апп өөрөө нээгдэнэ.</> : "18 нас хүрээгүй бол эцэг эхийн зөвшөөрөл хэрэгтэй."}
      footer={<SignOut />}
    >
      <p className="mb-4 leading-relaxed text-[#C9C4DC]">Имэйлээ нээгээрэй гэж хэлээрэй. Захидал spam хавтсанд орсон байж магадгүй.</p>
      <form onSubmit={again} className="space-y-4">
        <Field label="Хаяг буруу бол засаарай" type="email" value={address} onChange={(e) => setAddress(e.target.value)} required autoComplete="off" />
        <button type="submit" disabled={busy} className="btn-game w-full !py-4 text-base">{busy ? "Явуулж байна..." : "Захидал дахин явуулах"}</button>
      </form>
      <WhileYouWait />
      <DeleteAccount />
    </AuthScreen>
  );
}

async function leave() {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
  // A full load, so nothing of the old session stays in memory
  window.location.href = "/login";
}

function SignOut() {
  return <button onClick={leave} className="min-h-11 font-bold text-[#C8FF3D]">Гарах</button>;
}
