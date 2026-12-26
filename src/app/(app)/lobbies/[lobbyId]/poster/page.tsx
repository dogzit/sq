"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Download, FileText, Share2 } from "lucide-react";
import { toast } from "sonner";
import Boss from "@/components/boss/Boss";
import EmptyState from "@/components/EmptyState";
import { joinLink } from "@/components/InviteSheet";
import QrCode from "@/components/QrCode";
import TopBar from "@/components/TopBar";
import { saveFile, sendFile } from "@/lib/canvas";
import { TEACHER_ONLY } from "@/lib/classroom-rules";
import { toPdf } from "@/lib/pdf";
import { drawLetter, drawPoster, type ClassSheet } from "@/lib/poster";
import { useLobby } from "@/lib/swr";
import { useDrawing } from "@/lib/use-drawing";

const SHEETS = [
  { key: "poster", label: "Хананд", hint: "Ангийнхаа хаалга, самбарын хажууд хадаарай. Сурагч утасныхаа камераар уншуулаад бүртгүүлнэ. Хар цагаан принтерт ч болно." },
  { key: "letter", label: "Эцэг эхэд", hint: "Хүүхдүүдэд бүртгүүлэхээс нь өмнө тараах эсвэл эцэг эхийн чатад зургаар нь явуулаарай. Доод зураас дээр нэр, утсаа бичнэ." },
] as const;

function Sheets({ sheet }: { sheet: ClassSheet }) {
  const art = useRef<HTMLDivElement>(null);
  const [which, setWhich] = useState<(typeof SHEETS)[number]>(SHEETS[0]);
  const poster = which.key === "poster";
  const fileName = poster ? "sidequest-zuragt-huudas" : "sidequest-etseg-ehed";
  const { drawing, failed } = useDrawing(`${which.key} ${sheet.name} ${sheet.code}`, () => (poster ? drawPoster(art.current!, sheet) : drawLetter(sheet)), fileName);
  const [busy, setBusy] = useState(false);

  async function print() {
    if (!drawing) return;
    setBusy(true);
    try {
      if ((await sendFile(await toPdf(drawing.canvas, fileName))) === "saved") toast.success("PDF татагдлаа. A4 цаасан дээр хэвлээрэй");
    } catch {
      toast.error("PDF болгож чадсангүй. Зургаар нь татаад үзээрэй");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-4 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_17rem] lg:content-start lg:gap-x-10 lg:px-8">
      {/* The drawings that the poster is made of. Nobody sees them here. */}
      <div ref={art} aria-hidden="true" className="pointer-events-none fixed left-[-200vw] top-0 h-px w-px overflow-hidden">
        <div data-art="boss"><Boss id="SCROLL" mood="idle" health={0.6} still /></div>
        <div data-art="qr"><QrCode text={joinLink(sheet.code)} label="" /></div>
      </div>

      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1 lg:col-start-2">
        {SHEETS.map((s) => (
          <button key={s.key} role="tab" aria-selected={which.key === s.key} onClick={() => setWhich(s)} className={`relative isolate min-h-11 rounded-xl text-[15px] font-bold transition-colors ${which.key === s.key ? "text-ink" : "text-muted-foreground"}`}>
            {which.key === s.key && <motion.span layoutId="sheet-tab" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {s.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-[15px] leading-snug text-muted-foreground lg:col-start-2">{which.hint}</p>

      <motion.div key={which.key} initial={{ opacity: 0, y: 24, rotate: -1.2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 240, damping: 24 }} className="mx-auto mt-4 aspect-[1654/2339] w-full max-w-[18.5rem] overflow-hidden sm:max-w-sm lg:col-start-1 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:max-w-[min(30rem,calc((100dvh-9rem)*.707))] rounded-lg bg-white shadow-[0_24px_60px_-20px_rgba(0,0,0,.7)]">
        {drawing ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={drawing.url} alt={poster ? `${sheet.name} ангийн зурагт хуудас, код ${sheet.code}` : "Эцэг эх, асран хамгаалагчид өгөх захидал"} className="h-full w-full" />
        ) : failed ? (
          <p className="flex h-full items-center justify-center p-8 text-center font-semibold text-[#14101F]">Зурж чадсангүй. Хуудсаа дахин ачаална уу.</p>
        ) : (
          <div className="skeleton-shimmer h-full w-full" role="status" aria-label="Зурж байна" />
        )}
      </motion.div>

      <div className="mx-auto mt-5 flex max-w-sm gap-3 lg:col-start-2 lg:mx-0 lg:flex-wrap">
        <button onClick={print} disabled={!drawing || busy} className="btn-game inline-flex flex-1 items-center justify-center gap-2 !py-4 text-base lg:basis-full">
          <FileText size={20} aria-hidden="true" /> {busy ? "Бэлдэж байна..." : "Хэвлэх PDF"}
        </button>
        <button onClick={() => drawing && sendFile(drawing.file)} disabled={!drawing} aria-label="Зургаар нь илгээх" className="btn-game-outline flex w-14 items-center justify-center !px-0 lg:flex-1">
          <Share2 size={21} aria-hidden="true" />
        </button>
        <button onClick={() => drawing && saveFile(drawing.file)} disabled={!drawing} aria-label="Зургаар нь татах" className="btn-game-outline flex w-14 items-center justify-center !px-0 lg:flex-1">
          <Download size={21} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** What a teacher prints for the class: a poster with the code and a letter for the parents. */
export default function PosterPage() {
  const { lobby, isLoading, isError } = useLobby(useParams().lobbyId as string);
  return (
    <>
      <TopBar title="Хэвлэх хуудас" showBack />
      {lobby?.kind === "CLASSROOM" && lobby.code ? (
        <Sheets sheet={{ name: lobby.name, school: lobby.school, code: lobby.code }} />
      ) : isLoading ? (
        <div className="skeleton-shimmer m-4 h-[30rem] rounded-3xl" />
      ) : (
        <div className="mx-auto max-w-xl px-4 lg:mx-0 lg:max-w-none lg:px-8">
          <EmptyState title={isError?.message ?? TEACHER_ONLY} text="Хананд наах хуудас, эцэг эхэд өгөх захидал хоёулаа ангийн кодтой байдаг.">
            <Link href="/lobbies" className="btn-game">Багууд руу</Link>
          </EmptyState>
        </div>
      )}
    </>
  );
}
