"use client";

import { useState } from "react";
import { Ban, Flag, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import Sheet from "@/components/Sheet";
import { ApiError, fetchJson } from "@/lib/swr";

const REASONS = [
  ["BULLYING", "Дарамт, доромжлол"],
  ["SEXUAL", "Бэлгийн агуулга"],
  ["DANGER", "Аюултай, өөрийгөө эсвэл бусдыг гэмтээх"],
  ["HATE", "Ялгаварлал, үзэн ядалт"],
  ["SPAM", "Спам, залилан"],
  ["OTHER", "Өөр зүйл"],
] as const;

const send = (url: string, body: object) =>
  fetchJson(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const failed = (e: unknown) => void toast.error(e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");

/** The "..." button on other people's things: report it to the admins, or block the person. */
export default function SafetyMenu({ kind, subjectId, person, onBlocked, onRemove, className = "h-11 w-11" }: {
  kind: "USER" | "MESSAGE" | "COMMENT" | "SUBMISSION";
  subjectId?: string;
  person: { id: string; displayName: string };
  onBlocked?: () => void;
  /** Take the thing away for everybody. Only for people who may do that, like the leader of a team. */
  onRemove?: () => void;
  className?: string;
}) {
  const [view, setView] = useState<"menu" | "report" | "block" | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  async function block() {
    await send("/api/blocks", { userId: person.id });
    mutate("/api/blocks");
    onBlocked?.();
  }

  async function run(work: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await work();
      toast.success(done);
      setView(null);
      setReason("");
      setNote("");
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  }

  function report(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send("/api/reports", { kind, subjectId, userId: person.id, reason, note: note.trim() || undefined });
      if (alsoBlock) await block();
    }, "Баярлалаа. Админ үзнэ.");
  }

  return (
    <>
      <button onClick={() => setView("menu")} aria-label={`${person.displayName}: мэдэгдэх, блоклох`} className={`press relative flex flex-shrink-0 items-center justify-center text-muted-foreground hover:text-foreground ${className}`}>
        <MoreHorizontal size={19} aria-hidden="true" />
      </button>
      <Sheet open={view !== null} onClose={() => setView(null)} title={view === "report" ? "Юу болсон бэ?" : view === "block" ? "Блоклох уу?" : person.displayName}>
        {view === "menu" && (
          <ul>
            {onRemove && (
              <li className="border-b border-border">
                <button onClick={() => { setView(null); onRemove(); }} className="flex min-h-14 w-full items-center gap-3.5 text-left font-semibold">
                  <Trash2 size={21} aria-hidden="true" /> Устгах
                </button>
              </li>
            )}
            <li className="border-b border-border">
              <button onClick={() => setView("report")} className="flex min-h-14 w-full items-center gap-3.5 text-left font-semibold">
                <Flag size={21} aria-hidden="true" /> Админд мэдэгдэх
              </button>
            </li>
            <li>
              <button onClick={() => setView("block")} className="flex min-h-14 w-full items-center gap-3.5 text-left font-semibold text-neon-red">
                <Ban size={21} aria-hidden="true" /> Блоклох
              </button>
            </li>
          </ul>
        )}

        {view === "report" && (
          <form onSubmit={report}>
            <fieldset>
              <legend className="mb-2 text-muted-foreground">{person.displayName} чамайг мэдэгдсэнийг мэдэхгүй.</legend>
              {REASONS.map(([value, label]) => (
                <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-border font-semibold last:border-0">
                  <input type="radio" name="reason" value={value} required checked={reason === value} onChange={() => setReason(value)} className="h-5 w-5 flex-shrink-0 accent-[var(--volt)]" />
                  {label}
                </label>
              ))}
            </fieldset>
            <label className="mt-3 block text-sm font-semibold">
              Нэмж хэлэх үү?
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className="mt-1.5 w-full resize-none rounded-xl border border-border bg-secondary px-4 py-3 text-base font-normal outline-none focus:border-volt" />
            </label>
            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--volt)]" />
              Мөн блоклох
            </label>
            {(reason === "DANGER" || reason === "BULLYING") && (
              <p className="mt-3 rounded-xl bg-secondary px-4 py-3 text-sm leading-relaxed">Одоо аюултай бол 102 руу залга. Хүүхдийн тусламжийн утас 108 үнэгүй, 24 цагаар ажилладаг.</p>
            )}
            <button type="submit" disabled={busy || !reason} className="btn-game mt-4 w-full">{busy ? "Илгээж байна..." : "Илгээх"}</button>
          </form>
        )}

        {view === "block" && (
          <>
            <p className="leading-relaxed text-muted-foreground"><b className="text-foreground">{person.displayName}</b> юу бичиж, ямар зураг оруулсан нь чамд харагдахгүй. Та хоёр найз биш болж, бие биеэ хайж олох, урих, газрын зураг дээр харах боломжгүй болно. Түүнд мэдэгдэхгүй. Профайлаасаа буцааж болно.</p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setView(null)} className="btn-game-outline flex-1">Болих</button>
              <button onClick={() => run(block, "Блоклолоо")} disabled={busy} className="btn-game btn-pink flex-1">Блоклох</button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}
