"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronsDown, ChevronsUp, Clock, Coins, Gift, X } from "lucide-react";
import { toast } from "sonner";
import CityScene from "@/components/boss/CityScene";
import CountUp from "@/components/CountUp";
import EarnList, { COIN_WAYS } from "@/components/EarnList";
import EmptyState from "@/components/EmptyState";
import ItemArt from "@/components/ItemArt";
import PairAvatars from "@/components/pair/PairAvatars";
import Sheet from "@/components/Sheet";
import TitleTag from "@/components/TitleTag";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import { INVITE_FRAME } from "@/lib/invite-rules";
import { isPairFrame, pairFrameBase, pairFrameHalf } from "@/lib/pair-content";
import { effectPercent, timeLeft, type ItemType, type Rarity } from "@/lib/shop-catalog";
import { ApiError, fetchJson, usePair, useShop, useUser } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";

interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  itemType: ItemType;
  value: string;
  iconEmoji: string;
  rarity: Rarity;
  durationHours: number;
}

interface Purchase {
  id: string;
  used: boolean;
  shopItemId: string;
  item: ShopItem;
}

interface Effect {
  id: string;
  multiplier: number;
  expiresAt: string;
  /** Who sent it, null when it is my own */
  from: string | null;
}

interface Person {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  equippedFrameValue?: string | null;
}

type Tab = "frames" | "titles" | "power" | "bag";

const TABS: { id: Tab; label: string }[] = [
  { id: "frames", label: "Хүрээ" },
  { id: "titles", label: "Цол" },
  { id: "power", label: "Хүч" },
  { id: "bag", label: "Цүнх" },
];

const POWER: { title: string; hint: string; type: ItemType }[] = [
  { title: "Өөртөө", hint: "Асаамагц XP чинь нэмэгдэж эхэлнэ", type: "XP_BOOST" },
  { title: "Найздаа", hint: "Найздаа бэлэглэ. Тэр илүү XP цуглуулна", type: "BUFF" },
  { title: "Шоглоом", hint: "Найзынхаа XP-г түр багасга", type: "DEBUFF" },
  { title: "Quest солих", hint: "Таалагдаагүй quest-ээ өөр болго", type: "QUEST_REROLL" },
];

const RARITY: Record<Rarity, { mn: string; card: string; text: string }> = {
  COMMON: { mn: "Энгийн", card: "bg-[#231F35]", text: "text-muted-foreground" },
  RARE: { mn: "Ховор", card: "bg-[#0D2C3B]", text: "text-neon-blue" },
  EPIC: { mn: "Гоц", card: "bg-[#2B1E57]", text: "text-neon-violet" },
  LEGENDARY: { mn: "Домог", card: "foil bg-[#3A2A08]", text: "text-neon-gold" },
};

const isCosmetic = (i: ShopItem) => i.itemType === "TITLE" || i.itemType === "AVATAR_FRAME";
const isEffect = (i: ShopItem) => i.itemType === "XP_BOOST" || i.itemType === "BUFF" || i.itemType === "DEBUFF";

export default function ShopPage() {
  const { user, mutate: mutateUser } = useUser();
  const { items, purchased, effects, isLoading, isError, mutate } = useShop() as {
    items: ShopItem[]; purchased: Purchase[]; effects: Effect[]; isLoading: boolean; isError: unknown; mutate: () => Promise<unknown>;
  };
  const { pair } = usePair();
  const [tab, setTab] = useState<Tab>("frames");
  const [picked, setPicked] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [choosing, setChoosing] = useState(false);
  const wide = useWide();

  const coins = user?.coins ?? 0;
  const mine = (item: ShopItem) => purchased.filter((p) => p.shopItemId === item.id && !p.used);
  const worn = (item: ShopItem) => (item.itemType === "TITLE" ? user?.equippedTitle : pairFrameBase(user?.equippedFrameValue ?? "")) === item.value;
  const byPrice = [...items].sort((a, b) => a.price - b.price);
  const bag = byPrice.filter((i) => mine(i).length > 0);

  const frame = picked?.itemType === "AVATAR_FRAME" ? picked.value : user?.equippedFrameValue;
  const title = picked?.itemType === "TITLE" ? picked.value : user?.equippedTitle;
  const me = { displayName: user?.displayName ?? "?", avatarUrl: user?.avatarUrl ?? null };

  // A frame for two is always shown on two: with the partner, or with an empty place next to me
  const other = pair?.partner ?? { displayName: "♥", avatarUrl: null };
  const duo = (value: string, size: number) => (
    <PairAvatars
      left={pair?.side === "partner" ? other : me}
      right={pair?.side === "partner" ? me : other}
      size={size}
      frames={[pairFrameHalf(value, "asker"), pairFrameHalf(value, "partner")]}
    />
  );
  const needsPair = (item: ShopItem) => isPairFrame(item.value) && !pair;
  /** Won in an event or got with a friend, never sold */
  const toWin = (item: ShopItem) => item.price === 0 && mine(item).length === 0;
  const byFriend = (item: ShopItem) => item.value === INVITE_FRAME;

  /** Send one request, show its error, and read the shop and the coins again. True when it worked. */
  async function send(url: string, body: unknown, done: string): Promise<boolean> {
    setBusy(true);
    try {
      await fetchJson(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      await Promise.all([mutate(), mutateUser()]);
      buzz([20, 40, 30]);
      toast.success(done);
      return true;
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа гарлаа");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const buy = (item: ShopItem) => send("/api/shop", { shopItemId: item.id }, `${item.name} чинийх боллоо`);

  const wear = (item: ShopItem, on: boolean) =>
    send(item.itemType === "TITLE" ? "/api/shop/equip-title" : "/api/shop/equip-frame", { purchaseId: on ? mine(item)[0]?.id : null }, on ? "Зүүлээ" : "Тайллаа");

  async function use(item: ShopItem, targetUserId: string, done: string) {
    setChoosing(false);
    if (await send("/api/shop/use", { purchaseId: mine(item)[0]?.id, targetUserId }, done)) setPicked(null);
  }

  /** The people the server accepts: friends and team mates. */
  async function choosePerson() {
    if (!user) return;
    setChoosing(true);
    try {
      const [fr, lo] = await Promise.all([fetchJson("/api/friendships?status=ACCEPTED"), fetchJson("/api/lobbies")]);
      const all: Person[] = [
        ...(fr.friendships || []).map((f: { requester: Person; addressee: Person }) => (f.requester.id === user.id ? f.addressee : f.requester)),
        ...(lo.lobbies || []).flatMap((l: { kind: string; members: { user: Person }[] }) => (l.kind === "TEAM" ? l.members.map((m) => m.user) : [])),
      ];
      const byId = new Map(all.filter((p) => p.id !== user.id).map((p) => [p.id, p]));
      setPeople([...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName)));
    } catch {
      setChoosing(false);
      toast.error("Хүмүүсийг уншиж чадсангүй");
    }
  }

  const card = (item: ShopItem) => {
    const on = picked?.id === item.id;
    const count = mine(item).length;
    const look = RARITY[item.rarity] ?? RARITY.COMMON;
    const wide = item.itemType === "TITLE";
    return (
      <li key={item.id}>
        <button
          onClick={() => {
            buzz(10);
            setPicked(on ? null : item);
          }}
          aria-pressed={on}
          className={`press relative flex h-full w-full rounded-2xl text-white ${look.card} ${on ? "outline outline-[3px] outline-volt" : ""} ${wide ? "min-h-16 items-center gap-3 px-3.5 py-3 text-left" : "flex-col items-center gap-2 px-2 pb-3 pt-4 text-center"}`}
        >
          {wide ? (
            <span className="min-w-0 flex-1">
              <TitleTag title={item.value} size="lg" />
              <span className="mt-1.5 block text-[13px] leading-snug text-white/75">{item.description}</span>
            </span>
          ) : (
            <>
              {item.itemType === "AVATAR_FRAME" ? (
                <span className="flex h-[72px] items-center">{isPairFrame(item.value) ? duo(item.value, 40) : <UserAvatar user={me} size={54} linkToProfile={false} frameValue={item.value} />}</span>
              ) : (
                <ItemArt item={item} size={62} />
              )}
              <span className="line-clamp-2 text-[13px] font-bold leading-tight">{item.name}</span>
              {isEffect(item) && (
                <span className="-mt-1 text-xs font-semibold text-white/75">
                  <span className={`font-display text-[15px] font-bold ${item.itemType === "DEBUFF" ? "text-[#FF9DB8]" : "text-[#C8FF3D]"}`}>{effectPercent(item.value)}</span> {item.durationHours} цаг
                </span>
              )}
            </>
          )}
          <span className={`inline-flex flex-shrink-0 items-center gap-1 text-[13px] font-bold ${wide ? "" : "mt-auto"}`}>
            {isCosmetic(item) && count > 0 ? (
              <span className="inline-flex items-center gap-1 text-[#C8FF3D]"><Check size={15} strokeWidth={3} aria-hidden="true" /> {worn(item) ? "Зүүсэн" : "Чинийх"}</span>
            ) : toWin(item) ? (
              <span className="inline-flex items-center gap-1 text-[#FFC83D]"><Gift size={15} aria-hidden="true" /> {byFriend(item) ? "Найзаа урь" : "Event"}</span>
            ) : (
              <span className={`inline-flex items-center gap-1 ${coins >= item.price ? "text-[#FFC83D]" : "text-white/70"}`}><Coins size={15} aria-hidden="true" /> <span className="tnum">{item.price.toLocaleString("en-US")}</span></span>
            )}
          </span>
          {!isCosmetic(item) && count > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#C8FF3D] px-1.5 text-xs font-bold text-[#14200A] tnum">
              {count}<span className="sr-only"> ширхэг байгаа</span>
            </span>
          )}
        </button>
      </li>
    );
  };

  const grid = (list: ShopItem[]) => <ul className="grid grid-cols-3 gap-2.5 @md:grid-cols-4 @2xl:grid-cols-5">{list.map(card)}</ul>;

  return (
    <div className="relative">
      <TopBar
        title="Дэлгүүр"
        overlay
        showBack
        rightAction={
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/50 px-3 py-2 font-display text-[15px] font-bold text-[#FFC83D]">
            <Coins size={18} aria-hidden="true" /> <CountUp value={coins} from={coins} />
            <span className="sr-only">coin</span>
          </span>
        }
      />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8 lg:px-8 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-x-10">
        {/* Fitting room: whatever is picked on the shelves is worn here first. On a wide screen it stays beside them. */}
        <div className="lg:sticky lg:top-[5.25rem] lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <CityScene className="flex h-72 flex-col items-center justify-end pb-6 text-center lg:h-[19rem] lg:rounded-[2rem]">
            {/* What works on me right now, seen from every shelf */}
            <ul className="absolute left-4 top-[calc(4.25rem+env(safe-area-inset-top))] space-y-1.5 lg:top-10">
              {effects.map((e) => {
                const Arrow = e.multiplier >= 1 ? ChevronsUp : ChevronsDown;
                return timeLeft(e.expiresAt) && (
                  <li key={e.id} className="flex items-center gap-1 rounded-lg bg-black/50 py-1 pl-1.5 pr-2 text-[13px] font-bold tnum">
                    <Arrow size={16} strokeWidth={3} aria-hidden="true" className={e.multiplier >= 1 ? "text-[#C8FF3D]" : "text-[#FF7AB2]"} /> XP {effectPercent(e.multiplier)}
                  </li>
                );
              })}
            </ul>
            <motion.div key={frame ?? "none"} initial={{ scale: 0.82, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 15 }}>
              {isPairFrame(picked?.value) ? duo(picked!.value, 104) : <UserAvatar user={me} size={116} linkToProfile={false} frameValue={frame} />}
            </motion.div>
            <div className="mt-3 rounded-xl bg-[#0B0A12]/70 px-3 py-1 font-display text-xl font-extrabold leading-tight">{me.displayName}</div>
            <div className="mt-1.5 h-8">
              <AnimatePresence mode="wait">
                {title && (
                  <motion.span key={title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="inline-block">
                    <TitleTag title={title} size="lg" />
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </CityScene>

          <AnimatePresence>
            {picked && (
              <motion.div
                key="counter"
                initial={wide ? { y: 14, opacity: 0 } : { y: 220 }}
                animate={{ y: 0, opacity: 1 }}
                exit={wide ? { opacity: 0, transition: { duration: 0 } } : { y: 220 }}
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
                className="fixed inset-x-0 bottom-[calc(3.55rem+env(safe-area-inset-bottom))] z-[60] rounded-t-[1.5rem] border-t border-border bg-card px-4 pb-4 pt-3.5 lg:static lg:z-auto lg:mt-4 lg:rounded-[1.5rem] lg:border"
              >
                <div className="mx-auto max-w-xl">
                  <div className="flex items-center gap-3.5">
                    <motion.span key={picked.id} initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 420, damping: 14 }} className="flex h-16 w-16 flex-shrink-0 items-center justify-center">
                      {isPairFrame(picked.value) ? duo(picked.value, 32) : picked.itemType === "AVATAR_FRAME" ? <UserAvatar user={me} size={48} linkToProfile={false} frameValue={picked.value} /> : <ItemArt item={picked} size={58} />}
                    </motion.span>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold leading-tight">
                        {picked.name} <span className={`text-[13px] font-semibold ${(RARITY[picked.rarity] ?? RARITY.COMMON).text}`}>{(RARITY[picked.rarity] ?? RARITY.COMMON).mn}</span>
                      </div>
                      <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                        {isEffect(picked) && `${effectPercent(picked.value)} XP, ${picked.durationHours} цаг. `}{picked.description}.
                      </p>
                    </div>
                    <button onClick={() => setPicked(null)} aria-label="Хаах" className="press -mr-2 flex h-11 w-11 flex-shrink-0 items-center justify-center self-start text-muted-foreground"><X size={20} aria-hidden="true" /></button>
                  </div>

                  <div className="mt-3 flex gap-2.5">
                    {needsPair(picked) && <Link href="/pair" className="btn-game btn-pink flex-1 text-center">Эхлээд хостой болоорой</Link>}
                    {!needsPair(picked) && mine(picked).length > 0 &&
                      (isCosmetic(picked) ? (
                        <button onClick={() => wear(picked, !worn(picked))} disabled={busy} className={`flex-1 ${worn(picked) ? "btn-game-outline" : "btn-game"}`}>{worn(picked) ? "Тайлах" : "Зүүх"}</button>
                      ) : picked.itemType === "XP_BOOST" ? (
                        <button onClick={() => user && use(picked, user.id, `${picked.durationHours} цаг ${effectPercent(picked.value)} XP`)} disabled={busy} className="btn-game flex-1">Асаах</button>
                      ) : picked.itemType === "QUEST_REROLL" ? (
                        <p className="flex flex-1 items-center text-sm leading-snug">Багийн quest нээгээд «Өөр quest-ээр солих» дар.</p>
                      ) : (
                        <button onClick={choosePerson} disabled={busy} className="btn-game flex-1">Хэнд?</button>
                      ))}
                    {toWin(picked) && <Link href={byFriend(picked) ? "/lobbies" : "/event"} className="btn-game btn-gold flex-1 text-center">{byFriend(picked) ? "Багтаа найзаа урих" : "Quest хийж авна"}</Link>}
                    {!toWin(picked) && !needsPair(picked) && !(isCosmetic(picked) && mine(picked).length > 0) && (
                      <button onClick={() => buy(picked)} disabled={coins < picked.price || busy} className="btn-game btn-gold inline-flex flex-1 items-center justify-center gap-2">
                        <Coins size={18} aria-hidden="true" />
                        {coins < picked.price ? `${(picked.price - coins).toLocaleString("en-US")} дутуу` : `${mine(picked).length > 0 ? "Дахиад" : "Авах"} ${picked.price.toLocaleString("en-US")}`}
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {wide && !picked && (
            <nav aria-labelledby="earn" className="mt-4 rounded-[1.5rem] border border-border bg-card px-2 pb-2 pt-4">
              <h2 id="earn" className="px-2.5 pb-1 font-display text-lg font-bold">Coin хаанаас ирэх вэ?</h2>
              <EarnList ways={COIN_WAYS} tone="text-neon-gold" />
            </nav>
          )}
        </div>

        <div data-floor className="sticky top-0 z-30 bg-background px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:top-[4.5rem] lg:px-0">
          <div role="tablist" aria-label="Дэлгүүрийн хэсэг" className="mx-auto grid max-w-xl grid-cols-4 gap-1 rounded-2xl bg-secondary p-1 lg:max-w-none">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setPicked(null);
                }}
                className={`relative isolate min-h-11 rounded-xl text-sm font-bold transition-colors ${tab === t.id ? "text-ink" : "text-muted-foreground"}`}
              >
                {tab === t.id && <motion.span layoutId="shop-tab" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                {t.label}
                {t.id === "bag" && bag.length > 0 && <span className="ml-1 font-medium tnum">{bag.length}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className={`@container mx-auto w-full max-w-xl px-4 pt-2 lg:max-w-none lg:px-0 lg:pb-6 ${picked ? "pb-44" : "pb-6"}`}>
          {(tab === "power" || tab === "bag") && effects.map((e) => {
            const left = timeLeft(e.expiresAt);
            if (!left) return null;
            const up = e.multiplier >= 1;
            const Arrow = up ? ChevronsUp : ChevronsDown;
            return (
              <p key={e.id} className="mb-3 flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3">
                <Arrow size={26} strokeWidth={2.6} aria-hidden="true" className={`flex-shrink-0 ${up ? "text-volt" : "text-neon-pink"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-tight">XP {effectPercent(e.multiplier)}</span>
                  {e.from && <span className="block truncate text-[13px] text-muted-foreground">{e.from} {up ? "бэлэглэсэн" : "шоглосон"}</span>}
                </span>
                <span className="inline-flex flex-shrink-0 items-center gap-1 text-[13px] text-muted-foreground tnum"><Clock size={14} aria-hidden="true" /> {left}</span>
              </p>
            );
          })}

          {isLoading ? (
            <div className="grid grid-cols-3 gap-2.5 @md:grid-cols-4 @2xl:grid-cols-5">{Array.from({ length: 12 }, (_, i) => <div key={i} className="skeleton-shimmer h-36 rounded-2xl" />)}</div>
          ) : isError ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground">Дэлгүүрийг уншиж чадсангүй.</p>
              <button onClick={() => mutate()} className="btn-game mt-4">Дахин оролдох</button>
            </div>
          ) : tab === "frames" ? (
            <div className="space-y-8">
              {grid(byPrice.filter((i) => i.itemType === "AVATAR_FRAME" && !isPairFrame(i.value)))}
              <section>
                <h2 className="font-display text-xl font-bold leading-tight">Хоёр хүнд</h2>
                <p className="mb-3 mt-0.5 text-sm text-muted-foreground">Нэг нь авахад хоёуланд нь орно</p>
                {grid(byPrice.filter((i) => i.itemType === "AVATAR_FRAME" && isPairFrame(i.value)))}
              </section>
            </div>
          ) : tab === "titles" ? (
            <ul className="grid gap-2.5 @2xl:grid-cols-2">{byPrice.filter((i) => i.itemType === "TITLE").map(card)}</ul>
          ) : tab === "power" ? (
            <div className="grid gap-x-8 gap-y-8 @2xl:grid-cols-2">
              {POWER.map((shelf) => (
                <section key={shelf.type} className="@container min-w-0">
                  <h2 className="font-display text-xl font-bold leading-tight">{shelf.title}</h2>
                  <p className="mb-3 mt-0.5 text-sm text-muted-foreground">{shelf.hint}</p>
                  {grid(byPrice.filter((i) => i.itemType === shelf.type))}
                </section>
              ))}
            </div>
          ) : bag.length === 0 ? (
            <EmptyState title="Цүнх чинь хоосон байна" text="Quest хийж coin цуглуулаад дэлгүүрээс сонго. Авсан юм бүр энд хадгалагдана.">
              <Link href="/quests" className="btn-game">Quest сонгох</Link>
            </EmptyState>
          ) : (
            <div className="space-y-8">
              {bag.some((i) => !isCosmetic(i)) && grid(bag.filter((i) => !isCosmetic(i)))}
              {bag.some((i) => i.itemType === "AVATAR_FRAME") && grid(bag.filter((i) => i.itemType === "AVATAR_FRAME"))}
              {bag.some((i) => i.itemType === "TITLE") && <ul className="grid gap-2.5 @2xl:grid-cols-2">{bag.filter((i) => i.itemType === "TITLE").map(card)}</ul>}
            </div>
          )}
        </div>
      </div>

      <Sheet open={choosing} onClose={() => setChoosing(false)} title={picked?.itemType === "DEBUFF" ? "Хэнийг шоглох вэ?" : "Хэнд өгөх вэ?"}>
        {!people ? (
          <div className="skeleton-shimmer h-24 rounded-2xl" />
        ) : people.length === 0 ? (
          <p className="text-muted-foreground">Эхлээд найз нэм, эсвэл багт нэгд.</p>
        ) : (
          <ul className="space-y-2">
            {people.map((p) => (
              <li key={p.id}>
                <button onClick={() => picked && use(picked, p.id, `${p.displayName}: ${effectPercent(picked.value)} XP`)} className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-secondary px-3 py-2 text-left">
                  <UserAvatar user={p} size={40} linkToProfile={false} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold leading-tight">{p.displayName}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">@{p.username}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </div>
  );
}
