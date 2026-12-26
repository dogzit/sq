"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Download, FileText, PencilLine, Share2 } from "lucide-react";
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
  /** The number of the season that runs now, and the quests that it still needs */
  running: number;
  missing: number;
  /** The name on the newest paper */
  name: string | null;
}

/** The drawings that a paper is made of. Nobody sees them here. */
const Art = ({ ref, link }: { ref: React.Ref<HTMLDivElement>; link: string }) => (
  <div ref={ref} aria-hidden="true" className="pointer-events-none fixed left-[-200vw] top-0 h-px w-px overflow-hidden">
    <div key={link} data-art="qr"><QrCode text={`${typeof window === "undefined" ? "" : window.location.origin}${link}`} label="" /></div>
    {PILLARS.map((p) => <div key={p} data-art={p}><PillarIcon pillar={p} size={24} color="#fff" /></div>)}
  </div>
);

/** The sheet itself, as it comes out of the printer */
const Sheet = ({ url, failed, alt }: { url?: string; failed: boolean; alt: string }) => (
  <motion.div initial={{ opacity: 0, y: 28, rotate: -1.4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 22 }} className="aspect-[2339/1654] w-full overflow-hidden rounded-lg bg-[#FFFDF4] shadow-[0_20px_44px_-22px_rgba(0,0,0,.6)]">
    {url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={alt} className="h-full w-full" />
    ) : failed ? (
      <p className="flex h-full items-center justify-center p-8 text-center font-semibold text-[#14101F]">Зурж чадсангүй. Хуудсаа дахин ачаална уу.</p>
    ) : (
      <div className="skeleton-shimmer h-full w-full" role="status" aria-label="Зурж байна" />
    )}
  </motion.div>
);

/** A paper that is not real yet, with a word across it that says so. It follows the name while somebody types. */
function Draft({ cert, word, alt }: { cert: Omit<CertificateInfo, "code">; word: string; alt: string }) {
  const art = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let current = true;
    const soon = setTimeout(() => {
      drawCertificate(art.current!, { ...cert, code: "" }, "mn", word).then((c) => current && paper.current?.getContext("2d")!.drawImage(c, 0, 0, paper.current.width, paper.current.height), () => {});
    }, 300);
    return () => {
      current = false;
      clearTimeout(soon);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the season and the name say when the paper is another one
  }, [cert.season, cert.name, word]);
  return (
    <>
      <Art ref={art} link="/certificate" />
      <canvas ref={paper} width={1404} height={992} role="img" aria-label={alt} className="aspect-[2339/1654] w-full rounded-lg bg-[#FFFDF4] shadow-[0_20px_44px_-22px_rgba(0,0,0,.6)]" />
    </>
  );
}

/** Not enough quests yet: what the paper looks like, and how far it is */
function NotYet({ season, missing }: { season: number; missing: number }) {
  const today = new Date().toISOString();
  const done = CERT_FROM - missing;
  return (
    <div className="lg:pt-2">
      <Draft
        cert={{ season, name: "Чиний нэр", quests: 12, minutes: 420, days: 9, approvals: 0, rough: false, pillars: { MOVE: [4, 150], CREATE: [2, 80], CONNECT: [3, 110], KIND: [2, 40], EXPLORE: [1, 40] }, firstAt: today, lastAt: today, createdAt: today }}
        word="ЖИШЭЭ"
        alt="Жишээ гэрчилгээ: нэр, хийсэн quest, цаг, таван чиглэл"
      />
      <div className="mt-7 lg:mt-9 lg:flex lg:items-center lg:gap-10">
        <div className="lg:flex-1">
          <h1 className="font-display text-2xl font-extrabold leading-tight [text-wrap:balance]">{missing} quest дутуу байна</h1>
          <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">Нэг улиралд {CERT_FROM} quest батлуулмагц нэртэй гэрчилгээ авна. Сургууль, байгууллагад үзүүлж болно.</p>
        </div>
        <div className="mt-5 lg:mt-0">
          <ul className="flex gap-2" aria-label={`${CERT_FROM} quest-ээс ${done} болсон`}>
            {Array.from({ length: CERT_FROM }, (_, i) => (
              <li key={i} aria-hidden="true" className={`flex h-12 flex-1 items-center justify-center rounded-2xl font-display text-lg font-extrabold lg:w-14 lg:flex-none ${i < done ? "bg-volt text-ink" : "border-2 border-dashed border-border text-muted-foreground"}`}>
                {i < done ? <Check size={22} strokeWidth={3.4} /> : i + 1}
              </li>
            ))}
          </ul>
          <Link href="/quests" className="btn-game mt-4 block w-full text-center">Quest сонгох</Link>
        </div>
      </div>
    </div>
  );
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
      <Art ref={art} link={`/certificate/${cert.code}${lang === "en" ? "?lang=en" : ""}`} />

      <div role="tablist" aria-label="Хэл" className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1 lg:max-w-sm">
        {([["mn", "Монгол"], ["en", "English"]] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={lang === key} onClick={() => setLang(key)} className={`relative isolate min-h-11 rounded-xl text-[15px] font-bold transition-colors ${lang === key ? "text-ink" : "text-muted-foreground"}`}>
            {lang === key && <motion.span layoutId="cert-lang" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {label}
          </button>
        ))}
      </div>

      <Sheet url={drawing?.url} failed={failed} alt={`${CERT_TEXT[lang].title}: ${cert.name}, ${CERT_TEXT[lang].did(cert)}`} />

      <div className="mt-5 flex gap-3 lg:mx-auto lg:max-w-lg">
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

  const { seasons, running, missing } = data;
  const now = seasons.find((s) => s.season === picked) ?? seasons[0];
  if (!now) return <NotYet season={running} missing={missing} />;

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
        <div role="radiogroup" aria-label="Улирал" className="hide-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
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
        <form onSubmit={make} className="flex flex-col">
          <div className="order-last mt-8 lg:order-first lg:mb-8 lg:mt-0">
            <Draft cert={{ ...now.facts, season: now.season, name: name.trim() || "Чиний нэр", createdAt: new Date().toISOString() }} word="НООРОГ" alt="Гэрчилгээний ноорог" />
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-10">
            <div>
              <h1 className="font-display text-2xl font-extrabold leading-tight">{now.season}-р улиралд хийснээ цаасан дээр буулга</h1>
              <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                {([[now.facts.quests, "quest"], [time.value, time.unit], [now.facts.days, "өдөр"]] as const).map(([value, label]) => (
                  <div key={label} className="flex flex-col-reverse rounded-2xl bg-secondary px-2 py-4">
                    <dt className="text-[13px] text-muted-foreground">{label}</dt>
                    <dd className="font-display text-3xl font-extrabold tnum">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <label htmlFor="cert-name" className="mt-6 block text-sm font-semibold lg:mt-1">Гэрчилгээнд бичих нэр</label>
              <input id="cert-name" value={name} onChange={(e) => setTyped(e.target.value)} maxLength={CERT_NAME} required autoComplete="name" className="mt-1.5 w-full rounded-xl border border-border bg-secondary px-4 py-3.5 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-volt/40" />
              <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">Сургууль, байгууллагад үзүүлэх бол жинхэнэ нэрээ бич. Гэрчилгээ, түүний QR кодыг үзсэн хүнд энэ нэр харагдана.</p>
              <button type="submit" disabled={busy || name.trim().length < 2} className="btn-game mt-5 w-full !py-4 text-base">{busy ? "Бэлдэж байна..." : "Гэрчилгээ гаргах"}</button>
              {now.running && <p className="mt-3 text-center text-sm text-muted-foreground">Улирал үргэлжилж байна. Дараа нь илүү олон quest-тэйгээр дахин гаргаж болно.</p>}
            </div>
          </div>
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
      <div className="mx-auto max-w-xl px-4 py-5 lg:max-w-none lg:px-8">
        <Suspense fallback={<div className="skeleton-shimmer h-[26rem] rounded-3xl" />}><Certificates /></Suspense>
      </div>
    </>
  );
}
