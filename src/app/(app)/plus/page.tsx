"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, ChevronRight, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import PaySheet from "@/components/PaySheet";
import { SkeletonList } from "@/components/Skeleton";
import { currentAccent, setAccent } from "@/lib/accent";
import { BOSSES, bossOfWeek } from "@/lib/bosses";
import { useWeekKey } from "@/lib/clock";
import { SOON } from "@/lib/features";
import { buzz } from "@/lib/haptics";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { ACCENTS, BOSS_LOOKS, PLANS, QUEST_THEMES, type Accent, type Product } from "@/lib/plans";
import { inStoreApp } from "@/lib/store-app";
import { ApiError, fetchJson, usePlus, useUser } from "@/lib/swr";

const H2 = "font-display text-2xl font-black leading-tight";
const chip = (on: boolean) => `press min-h-11 rounded-xl px-4 text-sm font-bold ${on ? "bg-volt text-ink" : "bg-secondary"}`;
const till = (iso: string | null) => (iso ? mongoliaDateKey(new Date(iso)).slice(5).replace("-", " сарын ") : "");

export default function PlusPage() {
  const { info, isError, mutate } = usePlus();
  const { mutate: refreshUser } = useUser();
  const [accent, pickAccent] = useState<Accent>("lime");
  const [store, setStore] = useState(true);
  const [order, setOrder] = useState<{ product: Product; lobbyId?: string; lobbyName?: string } | null>(null);
  const [lobbyId, setLobbyId] = useState<string | null>(null);

  useEffect(() => {
    pickAccent(currentAccent());
    setStore(inStoreApp());
  }, []);

  const paid = useCallback(() => {
    mutate();
    refreshUser();
  }, [mutate, refreshUser]);

  const lobby = info?.lobbies.find((l) => l.id === lobbyId) ?? info?.lobbies.find((l) => l.canManage) ?? info?.lobbies[0];
  const canPay = !!info?.canBuy && !store;
  const guest = bossOfWeek(useWeekKey());
  // The boss of an event keeps its own name, so the names are tried on an everyday one
  const boss = guest.special ? BOSSES[0] : guest;
  const look = lobby?.active && lobby.bossLook ? BOSS_LOOKS[lobby.bossLook] : null;

  function changeAccent(a: Accent) {
    if (!info?.plus.active) return;
    setAccent(a);
    pickAccent(a);
    buzz(10);
  }

  async function choose(body: { questTheme?: string | null; bossLook?: string | null }) {
    if (!info || !lobby) return;
    const before = info;
    buzz(10);
    mutate({ ...info, lobbies: info.lobbies.map((l) => (l.id === lobby.id ? { ...l, ...body } : l)) }, { revalidate: false });
    try {
      await fetchJson(`/api/lobbies/${lobby.id}/party`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch (e) {
      mutate(before, { revalidate: false });
      toast.error(e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");
    }
  }

  return (
    <>
      <div className="relative">
        <TopBar overlay showBack title="Plus" />
        <CityScene moon={false} tree="tall" className="flex h-[21rem] flex-col items-center justify-end px-4 pb-6 text-center lg:mx-8 lg:h-[19rem] lg:rounded-[2rem]">
          <motion.div key={look?.name ?? "boss"} initial={{ scale: 0.7, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 14 }}>
            <Boss id={boss.id} className="h-40" />
          </motion.div>
          <div className="mt-2 rounded-2xl bg-[#0B0A12] px-5 py-2.5">
            <p className="font-display text-2xl font-black leading-tight">{look?.name ?? boss.name}</p>
            <p className="text-[15px] text-white/85">{look?.line ?? boss.line}</p>
          </div>
        </CityScene>
      </div>

      <div className="mx-auto max-w-xl space-y-12 px-4 pb-16 pt-7 lg:max-w-none lg:px-8 lg:pb-0">
        {!info ? (
          isError ? <p className="py-10 text-center text-muted-foreground">Уншиж чадсангүй. Дахин оролдоно уу.</p> : <SkeletonList count={4} />
        ) : (
          <>
            {!info.paymentsOn && (
              <p className="rounded-2xl bg-volt px-5 py-4 text-ink">
                <strong className="font-display text-lg font-black">{info.freeUntil ? `${till(info.freeUntil)} хүртэл бүгдэд үнэгүй.` : "Одоогоор бүгдэд нээлттэй."}</strong>
                <span className="mt-1 block font-medium">{info.freeUntil ? "Түүнээс хойш хүсвэл л авна, өөрөө мөнгө татахгүй. Quest, босс, баг үнэгүй хэвээр." : "SideQuest хөгжүүлэлтийн шатандаа, одоогоор юу ч зарахгүй байгаа. Доорх бүхнийг үнэгүй хэрэглэ. Төлбөр эхлэхээс өмнө хэлнэ, өөрөө мөнгө татахгүй."}</span>
              </p>
            )}

            <div className="space-y-12 lg:grid lg:grid-cols-2 lg:gap-10 lg:space-y-0">
              <section>
                <div className="flex items-end justify-between gap-4">
                  <h2 className={H2}>Plus, чамд</h2>
                  <Price product="PLUS_30" on={info.paymentsOn || canPay} />
                </div>
                <Link href="/quests/for-me" className="press mt-5 flex items-center gap-4 rounded-3xl bg-secondary p-5">
                  <Sparkles size={34} className="flex-shrink-0 text-volt" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block text-lg font-bold leading-snug">Өдөр бүр зөвхөн чамд зориулсан quest</span>
                    <span className="mt-0.5 block text-muted-foreground">Сэтгэл санаа, зав, цаг агаарт чинь тааруулна. Plus-гүй бол долоо хоногт нэг.</span>
                  </span>
                  <ChevronRight size={20} className="text-muted-foreground" aria-hidden="true" />
                </Link>
                <h3 className="mt-7 font-semibold">Аппын өнгө</h3>
                <div role="group" aria-label="Аппын өнгө" className="mt-3 flex justify-between gap-2">
                  {ACCENTS.map((a) => (
                    <button key={a.key} onClick={() => changeAccent(a.key)} aria-pressed={accent === a.key} disabled={!info.plus.active} className="press flex flex-1 flex-col items-center gap-2 text-sm font-semibold disabled:opacity-50">
                      <span className={`flex h-14 w-14 items-center justify-center rounded-2xl text-[#14170A] ${accent === a.key ? "outline outline-[3px] outline-offset-[3px] outline-foreground" : ""}`} style={{ background: a.color }}>
                        {accent === a.key && <Check size={26} strokeWidth={3.4} aria-hidden="true" />}
                      </span>
                      {a.name}
                    </button>
                  ))}
                </div>
                <Status active={info.plus.active} until={info.plus.until} on={info.paymentsOn} />
                {canPay && <button onClick={() => setOrder({ product: "PLUS_30" })} className="btn-game mt-5 w-full">{info.plus.until && info.plus.active ? "30 хоног нэмэх" : "Plus авах"}</button>}
              </section>

              <section>
                <div className="flex items-end justify-between gap-4">
                  <h2 className={H2}>Багийн пасс</h2>
                  <Price product="PARTY_PASS_30" on={info.paymentsOn || canPay} />
                </div>
                <p className="mt-2 text-muted-foreground">Нэг хүн авбал бүх багт үйлчилнэ. Ахлагч нь сонгоно.</p>
                {!lobby ? (
                  <Link href="/lobbies" className="btn-game mt-5">Эхлээд багтай болох</Link>
                ) : (
                  <>
                    {info.lobbies.length > 1 && (
                      <div role="group" aria-label="Баг" className="mt-5 flex flex-wrap gap-2">
                        {info.lobbies.map((l) => <button key={l.id} onClick={() => setLobbyId(l.id)} aria-pressed={lobby.id === l.id} className={chip(lobby.id === l.id)}>{l.name}</button>)}
                      </div>
                    )}
                    <h3 className="mt-7 font-semibold">Маргаашийн quest-үүд юуны тухай байх вэ?</h3>
                    <Choices value={lobby.questTheme} none="Холимог" options={QUEST_THEMES} disabled={!lobby.active || !lobby.canManage} onPick={(k) => choose({ questTheme: k })} />
                    <h3 className="mt-7 font-semibold">Энэ удаа хэнтэй тулалдах вэ?</h3>
                    <Choices value={lobby.bossLook} none={boss.name} options={BOSS_LOOKS} disabled={!lobby.active || !lobby.canManage} onPick={(k) => choose({ bossLook: k })} />
                    {!lobby.canManage && <p className="mt-4 text-sm text-muted-foreground">«{lobby.name}» багийн ахлагч солино.</p>}
                    <Status active={lobby.active} until={lobby.until} on={info.paymentsOn} />
                    {canPay && <button onClick={() => setOrder({ product: "PARTY_PASS_30", lobbyId: lobby.id, lobbyName: lobby.name })} className="btn-game mt-5 w-full">{lobby.until && lobby.active ? "30 хоног нэмэх" : `«${lobby.name}» багт авах`}</button>}
                  </>
                )}
              </section>
            </div>

            <section>
              <h2 className="font-display text-xl font-bold">Юуг хэзээ ч зарахгүй вэ?</h2>
              <p className="mt-2 max-w-[60ch] text-muted-foreground">XP, coin, босс руу өгөх цохилт. Хувийн quest ч XP өгдөггүй. Чансаанд мөнгө биш, хийсэн зүйл чинь харагдана.</p>
            </section>
          </>
        )}
      </div>
      <PaySheet order={order} onClose={() => setOrder(null)} onPaid={paid} />
    </>
  );
}

/** Until something can be bought a price would only raise questions */
function Price({ product, on }: { product: Product; on: boolean }) {
  if (!on) return <p className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg bg-[#FFC83D] px-2.5 py-1.5 text-[13px] font-bold leading-none text-[#241800]"><Lock size={14} strokeWidth={2.6} aria-hidden="true" /> Төлбөр: {SOON.toLowerCase()}</p>;
  return <p className="flex-shrink-0 text-right font-display text-lg font-bold leading-tight tnum">{PLANS[product].price.toLocaleString("en-US")}₮<span className="block font-sans text-sm font-medium text-muted-foreground">{PLANS[product].days} хоног</span></p>;
}

function Status({ active, until, on }: { active: boolean; until: string | null; on: boolean }) {
  if (!on || !active || !until) return null;
  return <p className="mt-5 flex items-center gap-2 font-semibold text-volt"><Check size={19} strokeWidth={3} aria-hidden="true" /> {till(until)} хүртэл идэвхтэй</p>;
}

function Choices({ value, none, options, disabled, onPick }: {
  value: string | null;
  none: string;
  options: Record<string, { name: string }>;
  disabled: boolean;
  onPick: (key: string | null) => void;
}) {
  return (
    <div role="group" className="mt-3 flex flex-wrap gap-2">
      <button onClick={() => onPick(null)} aria-pressed={!value} disabled={disabled} className={`${chip(!value)} disabled:opacity-50`}>{none}</button>
      {Object.entries(options).map(([k, o]) => (
        <button key={k} onClick={() => onPick(k)} aria-pressed={value === k} disabled={disabled} className={`${chip(value === k)} disabled:opacity-50`}>{o.name}</button>
      ))}
    </div>
  );
}
