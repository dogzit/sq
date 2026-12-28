"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronRight, Hourglass, Printer, School, Trophy, UserPlus } from "lucide-react";
import { toast } from "sonner";
import ClassFields, { type ClassForm } from "@/components/classroom/ClassFields";
import ContestRow from "@/components/contest/ContestRow";
import Sheet from "@/components/Sheet";
import { TEAM_SIZE } from "@/lib/classroom-rules";
import { PARENT_CONSENT } from "@/lib/legal";
import { ApiError, fetchJson } from "@/lib/swr";

const row = "press flex min-h-[3.25rem] items-center gap-3 rounded-2xl bg-secondary px-4 py-2 text-[15px] font-semibold leading-snug";

/** Where a class stands: whether an admin has checked it, who is still on the way, and what its teacher can print. */
export default function ClassStatus({ lobby, leads, onChange }: {
  lobby: { id: string; school: string | null; approvedAt: string | null; classroom: { asked: boolean; onTheirWay: number | null } };
  leads: boolean;
  onChange: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState<ClassForm>({ school: lobby.school ?? "", note: "" });
  const [busy, setBusy] = useState(false);
  const { asked, onTheirWay } = lobby.classroom;

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetchJson(`/api/lobbies/${lobby.id}/classroom`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      toast.success("Илгээлээ. Хариу мэдэгдлээр ирнэ");
      setAsking(false);
      onChange();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <p className="flex items-center gap-2.5 px-1 font-semibold">
        <School size={21} className="flex-shrink-0 text-neon-gold" aria-hidden="true" />
        <span className="min-w-0">{lobby.school}</span>
        {lobby.approvedAt && <BadgeCheck size={20} className="flex-shrink-0 text-volt" role="img" aria-label="Админ шалгасан анги" />}
      </p>

      {leads && !lobby.approvedAt && (
        asked ? (
          <div className="flex items-center gap-3.5 rounded-2xl bg-neon-gold px-4 py-3.5 text-[#241800]">
            <Hourglass size={26} className="flex-shrink-0" aria-hidden="true" />
            <p className="text-[15px] leading-snug"><b className="block font-display text-base">Админ шалгаж байна</b>Тэр болтол {TEAM_SIZE} хүн орно. Хариу мэдэгдлээр ирнэ.</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-neon-pink px-4 py-3.5 text-[#22000E]">
            <p className="text-[15px] leading-snug"><b className="block font-display text-base">Ангийг хараахан баталж чадаагүй</b>Шалтгаан нь мэдэгдэлд байгаа. Одоохондоо {TEAM_SIZE} хүнтэй байж болно.</p>
            <button onClick={() => setAsking(true)} className="press mt-3 min-h-11 rounded-xl bg-[#22000E] px-5 text-[15px] font-bold text-white">Дахин илгээх</button>
          </div>
        )
      )}

      {!!onTheirWay && (
        <p className="flex items-center gap-3 rounded-2xl border border-border px-4 py-3 text-[15px] leading-snug">
          <UserPlus size={21} className="flex-shrink-0 text-neon-blue" aria-hidden="true" />
          <span><b>{onTheirWay} хүн замдаа.</b> {PARENT_CONSENT.on ? "Бүртгэлээ дуусгаагүй эсвэл эцэг эхийн хариу хүлээж байна." : "Бүртгэлээ дуусгаагүй байна."}</span>
        </p>
      )}

      <ContestRow />
      {leads && (
        <Link href={`/lobbies/${lobby.id}/poster`} className={row}>
          <Printer size={21} className="flex-shrink-0 text-volt" aria-hidden="true" />
          <span className="flex-1">Зурагт хуудас, эцэг эхийн захидал</span>
          <ChevronRight size={18} className="text-muted-foreground" aria-hidden="true" />
        </Link>
      )}
      {lobby.approvedAt && (
        <Link href="/leaderboard?of=classes" className={row}>
          <Trophy size={21} className="flex-shrink-0 text-neon-gold" aria-hidden="true" />
          <span className="flex-1">Ангиудын чансаа</span>
          <ChevronRight size={18} className="text-muted-foreground" aria-hidden="true" />
        </Link>
      )}

      <Sheet open={asking} onClose={() => setAsking(false)} title="Ангиа дахин шалгуулах">
        <form onSubmit={ask} className="space-y-4">
          <ClassFields value={form} onChange={setForm} />
          <button type="submit" disabled={busy} className="btn-game w-full">{busy ? "Илгээж байна..." : "Илгээх"}</button>
        </form>
      </Sheet>
    </div>
  );
}
