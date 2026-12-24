"use client";

import { useState } from "react";
import { toast } from "sonner";
import Sheet from "@/components/Sheet";
import { adminMutate } from "@/lib/admin/api";
import { fieldInput } from "@/lib/admin/styles";
import type { AdminClass } from "@/lib/admin/types";
import { MAX_WEEKS, MIN_CLASSES } from "@/lib/contest-rules";
import { mongoliaWeekKey } from "@/lib/mongolia-time";
import { isFreeDay } from "@/lib/school-days";
import { Field } from "./ui";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** This Monday and the next ten */
const mondays = () => Array.from({ length: 11 }, (_, i) => mongoliaWeekKey(new Date(Date.now() + i * WEEK_MS)));
const free = (monday: string) => isFreeDay(new Date(`${monday}T12:00:00+08:00`));
const words = (key: string) => `${Number(key.slice(5, 7))}-р сарын ${Number(key.slice(8))}`;

/** An admin puts classes against one boss. Talk to their teachers first. */
export default function ContestCreateModal({ classes, onClose, onDone }: { classes: AdminClass[]; onClose: () => void; onDone: () => void }) {
  const [starts] = useState(mondays);
  const [title, setTitle] = useState("");
  const [first, setFirst] = useState(() => starts.slice(1).find((m) => !free(m)) ?? starts[1]);
  const [weeks, setWeeks] = useState(2);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const schools = [...new Set(classes.map((c) => c.school))];
  const picked = classes.filter((c) => chosen.includes(c.id));
  const people = picked.reduce((sum, c) => sum + c.members, 0);
  const sides = new Set(picked.map((c) => c.school)).size;
  const toggle = (ids: string[], on: boolean) => setChosen((all) => (on ? [...new Set([...all, ...ids])] : all.filter((id) => !ids.includes(id))));

  async function create() {
    setBusy(true);
    const res = await adminMutate("POST", { type: "contest", title, first, weeks, classIds: chosen }).catch(() => null);
    if (res?.ok) {
      toast.success("Тэмцээн үүслээ");
      return onDone();
    }
    const d = await res?.json().catch(() => null);
    toast.error(d?.error ?? "Болсонгүй. Дахин оролдоно уу");
    setBusy(false);
  }

  return (
    <Sheet open onClose={onClose} title="Шинэ тэмцээн">
      <div className="space-y-4">
        <Field label="Нэр"><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="Өвлийн тулаан" className={fieldInput} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Эхлэх даваа гараг">
            <select value={first} onChange={(e) => setFirst(e.target.value)} className={fieldInput}>
              {starts.map((m, i) => <option key={m} value={m}>{words(m)}{i === 0 ? ", энэ долоо хоног" : free(m) ? ", амралт" : ""}</option>)}
            </select>
          </Field>
          <Field label="Хугацаа">
            <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className={fieldInput}>
              {Array.from({ length: MAX_WEEKS }, (_, i) => <option key={i} value={i + 1}>{i + 1} долоо хоног</option>)}
            </select>
          </Field>
        </div>

        {schools.map((school) => {
          const own = classes.filter((c) => c.school === school);
          const all = own.every((c) => chosen.includes(c.id));
          return (
            <fieldset key={school}>
              <legend className="flex w-full items-center justify-between gap-3">
                <span className="text-sm font-semibold">{school}</span>
                {own.length > 1 && <button type="button" onClick={() => toggle(own.map((c) => c.id), !all)} className="press min-h-11 text-sm font-semibold text-volt">{all ? "Бүгдийг болих" : "Бүгдийг сонгох"}</button>}
              </legend>
              {own.map((c) => (
                <label key={c.id} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-border last:border-0">
                  <input type="checkbox" checked={chosen.includes(c.id)} onChange={(e) => toggle([c.id], e.target.checked)} className="h-5 w-5 accent-[#C8FF3D]" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                  <span className="text-sm text-muted-foreground tnum">{c.members} хүн</span>
                </label>
              ))}
            </fieldset>
          );
        })}

        <p className="text-sm leading-relaxed text-muted-foreground">
          Багш нартай нь урьдчилж тохироорой. {chosen.length >= MIN_CLASSES
            ? `${chosen.length} анги, ${sides > 1 ? `${sides} сургууль` : "анги бүр өөрөө тал болно"}. Үүсгэмэгц ${people} хүнд мэдэгдэл очно.`
            : "Хамгийн багадаа хоёр анги сонго. Олон сургууль орвол сургуулиар, нэг сургууль бол ангиар өрсөлдөнө."}
        </p>
        <button onClick={create} disabled={busy || title.trim().length < 3 || chosen.length < MIN_CLASSES} className="btn-game w-full">{busy ? "Үүсгэж байна..." : "Үүсгэх"}</button>
      </div>
    </Sheet>
  );
}
