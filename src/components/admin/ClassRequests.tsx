"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/admin/ui";
import UserAvatar from "@/components/UserAvatar";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { adminMutate } from "@/lib/admin/api";
import { fieldInput } from "@/lib/admin/styles";
import type { AdminClassRequest } from "@/lib/admin/types";
import { formatTimeAgo } from "@/lib/utils";

function Request({ it, schools }: { it: AdminClassRequest; schools: string[] }) {
  const { reload } = useAdmin();
  const [name, setName] = useState(it.name);
  const [school, setSchool] = useState(it.school);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function decide(approve: boolean) {
    setBusy(true);
    const res = await adminMutate("PUT", { type: "classroom", id: it.id, approve, name, school, reason: reason?.trim() || undefined }).catch(() => null);
    if (res?.ok) {
      toast.success(approve ? "Анги баталлаа" : "Татгалзлаа");
      return reload();
    }
    const d = await res?.json().catch(() => null);
    toast.error(d?.error ?? "Болсонгүй. Дахин оролдоно уу");
    setBusy(false);
  }

  return (
    <li className="border-b border-border py-5 last:border-0">
      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <UserAvatar user={it.owner} size={34} />
        <span className="min-w-0 truncate"><b className="text-foreground">{it.owner.displayName}</b>, <a href={`mailto:${it.owner.email}`} className="underline underline-offset-4">{it.owner.email}</a>, {formatTimeAgo(new Date(it.updatedAt))}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary px-4 py-3">{it.checkNote}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_2fr]">
        <Field label="Анги"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} className={fieldInput} /></Field>
        <Field label="Сургууль" hint="Байгаа сургуулийг яг ижил бич: чансаанд нэг сургууль болно.">
          <input value={school} onChange={(e) => setSchool(e.target.value)} maxLength={60} list="known-schools" className={fieldInput} />
          <datalist id="known-schools">{schools.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
      </div>
      {reason !== null && (
        <div className="mt-3">
          <Field label="Яагаад татгалзав?" hint="Багшид яг энэ үгээр очно.">
            <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={200} placeholder="Жишээ нь: сургуулийн утас холбогдсонгүй, өөр дугаар бичээрэй" className={`${fieldInput} resize-none`} />
          </Field>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <button onClick={() => (reason === null ? setReason("") : decide(false))} disabled={busy || reason?.trim() === ""} className="btn-game-outline inline-flex flex-1 items-center justify-center gap-2"><X size={18} aria-hidden="true" /> Татгалзах</button>
        <button onClick={() => decide(true)} disabled={busy || !name.trim() || school.trim().length < 2} className="btn-game inline-flex flex-1 items-center justify-center gap-2"><Check size={18} strokeWidth={2.8} aria-hidden="true" /> Батлах</button>
      </div>
    </li>
  );
}

/** Teachers who opened a class. Call the school or write to it before saying yes: a class brings up to 45 minors together. */
export default function ClassRequests() {
  const { data } = useAdmin();
  if (!data?.inbox.classRequests.length) return null;
  return (
    <section className="mb-10">
      <h2 className="font-display text-xl font-bold leading-tight">Шалгах ангиуд</h2>
      <p className="mt-1 text-muted-foreground">Батлахаасаа өмнө сургууль руу нь залгаж, багш мөн эсэхийг асуугаарай. Баталсан анги 45 хүртэл хүүхдийг нэгтгэнэ.</p>
      <ul className="mt-2">
        {data.inbox.classRequests.map((it) => <Request key={`${it.id} ${it.updatedAt}`} it={it} schools={data.schools} />)}
      </ul>
    </section>
  );
}
