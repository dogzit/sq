"use client";

import { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Download, FileText, PencilLine, Share2 } from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import PillarIcon from "@/components/PillarIcon";
import QrCode from "@/components/QrCode";
import TopBar from "@/components/TopBar";
import { saveFile, sendFile } from "@/lib/canvas";
import { drawCertificate } from "@/lib/certificate-art";
import { CERT_FROM, CERT_NAME, CERT_TEXT, type CertLang, type CertificateInfo, type CertificateSeason } from "@/lib/certificate-rules";
import { toPdf } from "@/lib/pdf";
import { PILLARS } from "@/lib/pillars";
import { ApiError, fetchJson, useUser } from "@/lib/swr";
import { useDrawing } from "@/lib/use-drawing";
import { timeWords } from "@/lib/time-words";

interface Seasons {
  seasons: CertificateSeason[];
  /** Quests that the running season still needs */
  missing: number;
  /** The name on the newest paper */
  name: string | null;
}

/** The finished paper, in two languages, ready to print or to send */
function Paper({ cert, onRename }: { cert: CertificateInfo; onRename: () => void }) {
  const art = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState<CertLang>("mn");
  const [busy, setBusy] = useState(false);
  const fileName = `sidequest-${lang === "mn" ? "gerchilgee" : "certificate"}-${cert.season}`;
  const { drawing, failed } = useDrawing(`${cert.code} ${lang}`, () => drawCertificate(art.current!, cert, lang), fileName);

  async function print() {
    if (!drawing) return;
    setBusy(true);
    try {
      if ((await sendFile(await toPdf(drawing.canvas, fileName))) === "saved") toast.success("PDF татагдлаа");
    } catch {
      toast.error("PDF болгож чадсангүй. Зургаар нь татаад үзээрэй");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* The drawings that the paper is made of. Nobody sees them here. */}
      <div ref={art} aria-hidden="true" className="pointer-events-none fixed left-[-200vw] top-0 h-px w-px overflow-hidden">
        <div key={lang} data-art="qr"><QrCode text={`${typeof window === "undefined" ? "" : window.location.origin}/certificate/${cert.code}${lang === "en" ? "?lang=en" : ""}`} label="" /></div>
        {PILLARS.map((p) => <div key={p} data-art={p}><PillarIcon pillar={p} size={24} color="#fff" /></div>)}
      </div>

      <div role="tablist" aria-label="Хэл" className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
        {([["mn", "Монгол"], ["en", "English"]] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={lang === key} onClick={() => setLang(key)} className={`relative isolate min-h-11 rounded-xl text-[15px] font-bold transition-colors ${lang === key ? "text-ink" : "text-muted-foreground"}`}>
            {lang === key && <motion.span layoutId="cert-lang" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {label}
          </button>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 28, rotate: -1.4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 22 }} className="mt-5 aspect-[2339/1654] w-full overflow-hidden rounded-lg bg-[#FFFDF4] shadow-[0_20px_44px_-22px_rgba(0,0,0,.6)]">
        {drawing ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={drawing.url} alt={`${CERT_TEXT[lang].title}: ${cert.name}, ${CERT_TEXT[lang].did(cert)}`} className="h-full w-full" />
        ) : failed ? (
          <p className="flex h-full items-center justify-center p-8 text-center font-semibold text-[#14101F]">Зурж чадсангүй. Хуудсаа дахин ачаална уу.</p>
        ) : (
          <div className="skeleton-shimmer h-full w-full" role="status" aria-label="Зурж байна" />
        )}
      </motion.div>

      <div className="mt-5 flex gap-3">
        <button onClick={print} disabled={!drawing || busy} className="btn-game inline-flex flex-1 items-center justify-center gap-2 !py-4 text-base">
          <FileText size={20} aria-hidden="true" /> {busy ? "Бэлдэж байна..." : "PDF авах"}
        </button>
        <button onClick={() => drawing && sendFile(drawing.file)} disabled={!drawing} aria-label="Зургаар нь илгээх" className="btn-game-outline flex w-14 items-center justify-center !px-0">
          <Share2 size={21} aria-hidden="true" />
        </button>
        <button onClick={() => drawing && saveFile(drawing.file)} disabled={!drawing} aria-label="Зургаар нь татах" className="btn-game-outline flex w-14 items-center justify-center !px-0">
          <Download size={21} aria-hidden="true" />
        </button>
      </div>
      <button onClick={onRename} className="mx-auto mt-2 flex min-h-12 items-center gap-2 px-4 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <PencilLine size={17} aria-hidden="true" /> Нэр солих
      </button>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        QR кодыг нь уншуулсан хүн гэрчилгээ жинхэнэ эсэхийг шалгана. Тэнд цаасан дээрх нэр, тоо л гарна. Зураг, багийн нэр, хэрэглэгчийн нэр гарахгүй.
      </p>
    </>
  );
}

function Certificates() {
  const wanted = Number(useSearchParams().get("season"));
  const { user } = useUser();
  const { data, error, mutate } = useSWR<Seasons>("/api/certificates", (url: string) => fetchJson(url));
  const [picked, setPicked] = useState(wanted);
  const [typed, setTyped] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error) return <p className="py-20 text-center font-semibold">Уншиж чадсангүй. Хуудсаа дахин ачаална уу.</p>;
  if (!data) return <div className="skeleton-shimmer h-[26rem] rounded-3xl" />;

  const { seasons, missing } = data;
  const now = seasons.find((s) => s.season === picked) ?? seasons[0];
  if (!now) {
    return (
      <div className="py-10 text-center">
        <p className="font-display text-6xl font-extrabold text-volt tnum">{missing}</p>
        <p className="mx-auto mt-3 max-w-xs text-lg font-bold leading-snug">quest дутуу байна</p>
        <p className="mx-auto mt-2 max-w-xs leading-relaxed text-muted-foreground">Нэг улиралд {CERT_FROM} quest батлуулмагц нэртэй гэрчилгээ авна. Сургууль, байгууллагад үзүүлж болно.</p>
        <Link href="/quests" className="btn-game mt-6">Quest сонгох</Link>
      </div>
    );
  }

  const name = typed ?? now.made?.name ?? data.name ?? user?.displayName ?? "";
  const time = timeWords(now.facts.minutes);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetchJson("/api/certificates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ season: now.season, name }) });
      await mutate();
      setRenaming(false);
      setTyped(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {seasons.length > 1 && (
        <div role="radiogroup" aria-label="Улирал" className="hide-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          {seasons.map((s) => (
            <button key={s.season} role="radio" aria-checked={s === now} onClick={() => { setPicked(s.season); setRenaming(false); }} className={`press min-h-11 whitespace-nowrap rounded-xl px-4 text-sm font-semibold ${s === now ? "bg-foreground text-background" : "bg-secondary text-secondary-foreground"}`}>
              {s.season}-р улирал{s.running && ", одоо"}
            </button>
          ))}
        </div>
      )}
      {now.made && !renaming ? (
        <Paper key={now.made.code} cert={now.made} onRename={() => setRenaming(true)} />
      ) : (
        <form onSubmit={make}>
          <h1 className="font-display text-2xl font-extrabold leading-tight">{now.season}-р улиралд хийснээ цаасан дээр буулга</h1>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            {([[now.facts.quests, "quest"], [time.value, time.unit], [now.facts.days, "өдөр"]] as const).map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse rounded-2xl bg-secondary px-2 py-4">
                <dt className="text-[13px] text-muted-foreground">{label}</dt>
                <dd className="font-display text-3xl font-extrabold tnum">{value}</dd>
              </div>
            ))}
          </dl>
          <label htmlFor="cert-name" className="mt-6 block text-sm font-semibold">Гэрчилгээнд бичих нэр</label>
          <input id="cert-name" value={name} onChange={(e) => setTyped(e.target.value)} maxLength={CERT_NAME} required autoComplete="name" className="mt-1.5 w-full rounded-xl border border-border bg-secondary px-4 py-3.5 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-volt/40" />
          <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">Сургууль, байгууллагад үзүүлэх бол жинхэнэ нэрээ бич. Гэрчилгээ, түүний QR кодыг үзсэн хүнд энэ нэр харагдана.</p>
          <button type="submit" disabled={busy || name.trim().length < 2} className="btn-game mt-5 w-full !py-4 text-base">{busy ? "Бэлдэж байна..." : "Гэрчилгээ гаргах"}</button>
          {now.running && <p className="mt-3 text-center text-sm text-muted-foreground">Улирал үргэлжилж байна. Дараа нь илүү олон quest-тэйгээр дахин гаргаж болно.</p>}
        </form>
      )}
    </>
  );
}

/** What I did in one season, as a paper with my name on it */
export default function CertificatePage() {
  return (
    <>
      <TopBar title="Гэрчилгээ" showBack />
      <div className="mx-auto max-w-xl px-4 py-5">
        <Suspense fallback={<div className="skeleton-shimmer h-[26rem] rounded-3xl" />}><Certificates /></Suspense>
      </div>
    </>
  );
}
