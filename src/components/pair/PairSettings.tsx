"use client";

import { useState } from "react";
import { toast } from "sonner";
import SafetyMenu from "@/components/SafetyMenu";
import Sheet from "@/components/Sheet";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { PETS } from "@/lib/pair-content";
import { useUser, type PairView } from "@/lib/swr";
import PetArt from "./PetArt";
import { sendPair } from "./send";

const field = "mt-1.5 h-13 w-full rounded-2xl border border-border bg-secondary px-4 text-base focus:outline-none focus:ring-2 focus:ring-neon-pink";

export default function PairSettings({ open, onClose, pair, refresh }: { open: boolean; onClose: () => void; pair: PairView; refresh: () => Promise<unknown> }) {
  const { mutate: mutateUser } = useUser();
  const [name, setName] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const { partner, pet, shows } = pair;

  async function save(body: object, done?: string) {
    setBusy(true);
    if (await sendPair("", "PATCH", body)) {
      if (done) toast.success(done);
      await refresh();
    }
    setBusy(false);
  }

  async function end() {
    setBusy(true);
    if (await sendPair("", "DELETE")) {
      onClose();
      await Promise.all([refresh(), mutateUser()]);
    }
    setBusy(false);
    setEnding(false);
  }

  return (
    <Sheet open={open} onClose={() => { setEnding(false); onClose(); }} title={ending ? "Хосоо зогсоох уу?" : "Та хоёрын тохиргоо"}>
      {ending ? (
        <>
          <p className="leading-relaxed text-muted-foreground">{partner.displayName}-д мэдэгдэл очихгүй, гэхдээ түүний хуудас ч хаагдана. Амьтан, хариултуудыг чинь 30 хоног хадгална. Тэр хугацаанд дахин хос болбол бүгд буцаж ирнэ, үгүй бол бүрмөсөн устана.</p>
          <p className="mt-3 leading-relaxed text-muted-foreground">Чиний илгээсэн зураг чиний түүхэнд үлдэнэ. Та хоёр найз хэвээр байна.</p>
          <div className="mt-5 flex gap-3">
            <button onClick={() => setEnding(false)} className="btn-game-outline flex-1">Буцах</button>
            <button disabled={busy} onClick={end} className="btn-game btn-pink flex-1">Зогсоох</button>
          </div>
        </>
      ) : (
        <div className="space-y-7">
          <label className="block text-sm font-semibold">
            Анх танилцсан өдөр
            <input type="date" max={mongoliaDateKey()} min="2000-01-01" defaultValue={pair.metOn ?? ""} disabled={busy} onBlur={(e) => e.target.value !== (pair.metOn ?? "") && save({ metOn: e.target.value || null }, "Тоолуур шинэчлэгдлээ")} className={field} />
            <span className="mt-1.5 block font-normal leading-snug text-muted-foreground">Хоосон бол хос болсон өдрөөс тоолно.</span>
          </label>

          <div>
            <h3 className="text-sm font-semibold">Амьтан</h3>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {PETS.map((p) => (
                <button key={p.id} disabled={busy} aria-pressed={pet.kind === p.id} onClick={() => pet.kind !== p.id && save({ petKind: p.id })} className={`press flex flex-col items-center rounded-2xl bg-secondary pb-2.5 pt-2 text-sm font-semibold ${pet.kind === p.id ? "outline outline-[3px] -outline-offset-[3px] outline-neon-pink" : ""}`}>
                  <PetArt kind={p.id} stage={2} size={74} /> {p.name}
                </button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); save({ petName: name ?? "" }, "Нэр өглөө").then(() => setName(null)); }} className="mt-2 flex gap-2">
              <input value={name ?? pet.name ?? ""} onChange={(e) => setName(e.target.value)} maxLength={16} aria-label="Амьтны нэр" placeholder="Нэр өг" className={`${field} min-w-0 flex-1`} />
              {name !== null && name !== (pet.name ?? "") && <button disabled={busy} className="btn-game mt-1.5">Болсон</button>}
            </form>
          </div>

          <label className="flex cursor-pointer items-center gap-4">
            <span className="flex-1">
              <span className="block font-semibold">Профайл дээр харуулах</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{shows.me && !shows.partner ? `${partner.displayName} бас асаавал харагдана.` : "Хоёулаа асаасан үед найзууд, багийнхан чинь харна."}</span>
            </span>
            <input type="checkbox" role="switch" checked={shows.me} disabled={busy} onChange={(e) => save({ shows: e.target.checked })} className="h-7 w-7 flex-shrink-0 accent-[#FF3D8B]" />
          </label>

          <div className="border-t border-border pt-2">
            <div className="flex min-h-14 items-center justify-between">
              <span className="font-semibold">Мэдэгдэх, блоклох</span>
              <SafetyMenu kind="USER" person={partner} onBlocked={() => { onClose(); refresh(); }} />
            </div>
            <button onClick={() => setEnding(true)} className="flex min-h-14 w-full items-center font-semibold text-neon-red">Хосоо зогсоох</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
