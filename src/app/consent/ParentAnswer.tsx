"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, House, ShieldCheck, Trash2, Unlink, X } from "lucide-react";
import Sheet from "@/components/Sheet";
import { CONTACT_EMAIL, CONTACT_PHONE, OPERATOR_NAME, RELATIONS } from "@/lib/legal";
import { ApiError, fetchJson } from "@/lib/swr";

interface Consent {
  status: "PENDING" | "GRANTED" | "REFUSED";
  child: { displayName: string; username: string; since: string };
  decidedAt: string | null;
}

const FACTS = [
  "Өдөр бүр жижиг даалгавар авч, найзуудтайгаа хийгээд зургаар баталдаг.",
  "Бид нэр, имэйл, төрсөн өдөр, оруулсан зураг, багийн чатыг нь хадгална. Байршлыг зөвхөн өөрөө асаасан үед багийнхан нь харна.",
  "Хүсвэл насаараа ойр (2 жилээс ихгүй зөрүүтэй) найзтайгаа хос болж, хамт хийх зүйл сонгож болно. 18 хүрсэн хүн хүрээгүй хүнтэй хос болж чадахгүй.",
  "Мэдээлэл гадаадын сервер дээр хадгалагдана. Зарахгүй, зар сурталчилгаанд ашиглахгүй.",
  "Мөнгө шаардахгүй. Дарамталсан хүнийг мэдэгдэх, блоклох товчтой.",
];

const call = (body: object): Promise<Consent & { deleted?: boolean; code?: string }> =>
  fetchJson("/api/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const reasonOf = (e: unknown) => (e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");

/** A parent or guardian answers for a child. The token comes after the # in the link. */
export default function ParentAnswer() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [consent, setConsent] = useState<Consent | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t = window.location.hash.slice(1);
    setToken(t);
    if (!t) return setError("Холбоос дутуу байна. Захидал дээрх товчийг дахин дарна уу.");
    call({ action: "view", token: t }).then(setConsent).catch((e) => setError(reasonOf(e)));
  }, []);

  async function answer(action: "grant" | "refuse") {
    setBusy(true);
    setProblem("");
    try {
      setConsent(await call(action === "grant" ? { action, token, name, relation, adult } : { action, token }));
      window.scrollTo({ top: 0 });
    } catch (e) {
      setProblem(reasonOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function erase() {
    setBusy(true);
    setProblem("");
    try {
      await call({ action: "delete", token });
      setGone(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setProblem(reasonOf(e));
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  async function playTogether() {
    setBusy(true);
    setProblem("");
    try {
      const { code } = await call({ action: "family", token });
      router.push(`/join/${code}`);
    } catch (e) {
      setProblem(reasonOf(e));
      setBusy(false);
    }
  }

  const asked = !!consent && !gone && !error && consent.status !== "GRANTED";
  const contact = <><a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline underline-offset-4">{CONTACT_EMAIL}</a>{CONTACT_PHONE && <>, <a href={`tel:${CONTACT_PHONE.replace(/[^+\d]/g, "")}`} className="font-semibold underline underline-offset-4 tnum">{CONTACT_PHONE}</a></>}.</>;
  const eraseButton = (
    <button onClick={() => setAsking(true)} disabled={busy} className="mt-3 flex min-h-12 items-center gap-2 font-semibold text-[#FF9BC4]">
      <Trash2 size={19} aria-hidden="true" /> Бүртгэл, мэдээллийг бүрмөсөн устгах
    </button>
  );

  return (
    <main lang="mn" className="dark min-h-dvh bg-[#0B0A12] text-[#F1EFF9]">
      <div className={`mx-auto max-w-xl px-5 pb-16 ${asked ? "lg:max-w-5xl" : ""}`}>
        <header className="flex h-16 items-center font-display text-xl font-extrabold">SideQuest</header>
        {gone ? (
          <section className="pt-8" role="status">
            <Check size={52} strokeWidth={3} className="text-[#C8FF3D]" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight">Бүгдийг устгалаа</h1>
            <p className="mt-3 text-[17px] leading-relaxed text-[#C9C4DC]">{consent?.child.displayName} нэртэй бүртгэл, зураг, бичсэн зүйл манай апп дээр үлдээгүй. Өгөгдлийн сангийн нөөц хуулбарт түр үлдэж болно.</p>
          </section>
        ) : error ? (
          <section className="pt-8" role="alert">
            <Unlink size={52} strokeWidth={2.2} className="text-[#FFC83D]" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight">Энэ холбоос нээгдсэнгүй</h1>
            <p className="mt-3 text-[17px] leading-relaxed text-[#C9C4DC]">{error}</p>
            {CONTACT_EMAIL && <p className="mt-6 leading-relaxed">Болохгүй бол бидэнд бичээрэй: {contact}</p>}
          </section>
        ) : !consent ? (
          <p className="py-16 text-[#A09AB8]" role="status">Ачаалж байна...</p>
        ) : consent.status === "GRANTED" ? (
          <section className="pt-8">
            <Check size={52} strokeWidth={3} className="text-[#C8FF3D]" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight">Та зөвшөөрсөн байна</h1>
            <p className="mt-3 text-[17px] leading-relaxed text-[#C9C4DC]">{consent.child.displayName} одоо SIDEQUEST ашиглаж болно. Бодлоо өөрчилбөл энэ хуудас руу дахин ороод зөвшөөрлөө буцаагаарай.</p>
            <div className="mt-8 rounded-3xl bg-[#161422] p-5">
              <House size={32} className="text-[#FFC83D]" aria-hidden="true" />
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight">Хамт тоглох уу?</h2>
              <p className="mt-2 leading-relaxed text-[#C9C4DC]">Гэр бүлийн багт өдөр бүр гэртээ хамт хийх жижиг зүйл ирнэ: утасгүй цай уух, шагай няслах, хамт хоол зохиох. Зургийг нь зөвхөн гэр бүлийнхэн чинь харна.</p>
              <button onClick={playTogether} disabled={busy} className="btn-game mt-5 w-full !py-4 text-base">Гэр бүлийн багт орох</button>
              <p className="mt-3 text-sm leading-relaxed text-[#A09AB8]">Танд өөрийн бүртгэл хэрэгтэй, нэг минут болно. Хүүхдийнхээ өөр багийн зураг, чат, байршил танд харагдахгүй.</p>
            </div>
            {problem && <p className="mt-4 font-semibold text-[#FF9BC4]" role="alert">{problem}</p>}
            <button onClick={() => answer("refuse")} disabled={busy} className="btn-game-outline mt-8 w-full">Зөвшөөрлөө буцаах</button>
            <p className="mt-3 text-sm text-[#A09AB8]">Буцаахад хүүхдийн бүртгэл шууд хаагдана. Мэдээлэл нь үлдэнэ, дараа дахин зөвшөөрч болно.</p>
            {eraseButton}
          </section>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_27rem] lg:items-start lg:gap-14">
            <div>
              <h1 className="pt-6 font-display text-[clamp(1.8rem,7vw,2.6rem)] font-black leading-[1.08] [text-wrap:balance]">
                {consent.child.displayName} таны зөвшөөрлийг хүсэж байна
              </h1>
              <p className="mt-3 text-[17px] leading-relaxed text-[#C9C4DC]">
                Хэрэглэгчийн нэр: <strong className="text-white">@{consent.child.username}</strong>. SIDEQUEST бол утсаа тавьж, найзуудтайгаа гадаа юм хийлгэх гэсэн апп{OPERATOR_NAME && `. Хариуцагч: ${OPERATOR_NAME}`}.
              </p>
              {consent.status === "REFUSED" && (
                <div className="mt-5 rounded-2xl bg-[#1C1929] px-4 py-3.5 leading-relaxed">
                  <p>Та зөвшөөрөөгүй тул бүртгэл хаалттай байна. Бодлоо өөрчилсөн бол энэ хуудсан дээр зөвшөөрч болно.</p>
                  {eraseButton}
                </div>
              )}
              <ul className="mt-7 space-y-4">
                {FACTS.map((f) => (
                  <li key={f} className="flex gap-3 leading-relaxed">
                    <ShieldCheck size={22} className="mt-0.5 flex-shrink-0 text-[#C8FF3D]" aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              <p className="mt-6 leading-relaxed">
                Дэлгэрэнгүй: <Link href="/privacy" target="_blank" className="font-semibold underline underline-offset-4">нууцлалын бодлого</Link>, <Link href="/terms" target="_blank" className="font-semibold underline underline-offset-4">үйлчилгээний нөхцөл</Link>.
                {CONTACT_EMAIL && <> Асуулт: {contact}</>}
              </p>
            </div>

            <div className="lg:sticky lg:top-6">
              <form onSubmit={(e) => { e.preventDefault(); answer("grant"); }} className="mt-9 space-y-5 rounded-3xl bg-[#161422] p-5">
                <label className="block text-sm font-semibold">
                  Таны нэр
                  <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" className="mt-1.5 h-13 w-full rounded-xl border border-[#3A3552] bg-[#0B0A12] px-4 text-base font-normal focus:border-[#C8FF3D] focus:outline-none focus:ring-2 focus:ring-[#C8FF3D]/40" />
                </label>
                <fieldset>
                  <legend className="mb-1.5 text-sm font-semibold">Та хүүхдийн хэн бэ?</legend>
                  <div className="flex flex-wrap gap-2">
                    {RELATIONS.map((r) => (
                      <label key={r} className="cursor-pointer">
                        <input type="radio" name="relation" value={r} required checked={relation === r} onChange={() => setRelation(r)} className="peer sr-only" />
                        <span className="flex h-12 items-center rounded-xl bg-[#2A263C] px-4 font-semibold peer-checked:bg-[#C8FF3D] peer-checked:text-[#141021] peer-focus-visible:ring-2 peer-focus-visible:ring-white">{r}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
                  <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-6 w-6 flex-shrink-0 accent-[#C8FF3D]" />
                  <span>Би 18 нас хүрсэн, энэ хүүхдийн хууль ёсны төлөөлөгч. Мэдээллийг нь нууцлалын бодлогод бичсэнээр хадгалж, ашиглахыг зөвшөөрч байна.</span>
                </label>
                {problem && <p className="font-semibold text-[#FF9BC4]" role="alert">{problem}</p>}
                <button type="submit" disabled={busy} className="btn-game w-full !py-4 text-base">{busy ? "Түр хүлээнэ үү..." : "Зөвшөөрч байна"}</button>
              </form>
              {consent.status === "PENDING" && (
                <button onClick={() => answer("refuse")} disabled={busy} className="mx-auto mt-4 flex min-h-12 items-center gap-2 px-4 font-semibold text-[#C9C4DC]">
                  <X size={19} aria-hidden="true" /> Зөвшөөрөхгүй
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Бүрмөсөн устгах уу?">
        <p className="leading-relaxed text-muted-foreground">{consent?.child.displayName} нэртэй бүртгэл, оруулсан зураг, бичлэг, чат, оноо бүгд устна. Буцааж сэргээх боломжгүй.</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setAsking(false)} className="btn-game-outline flex-1">Болих</button>
          <button onClick={erase} disabled={busy} className="btn-game btn-pink flex-1">{busy ? "Устгаж байна..." : "Тийм, устга"}</button>
        </div>
      </Sheet>
    </main>
  );
}
