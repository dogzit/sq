"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Backpack, Check, Coins } from "lucide-react";
import TopBar from "@/components/TopBar";
import Sheet from "@/components/Sheet";
import CityScene from "@/components/boss/CityScene";
import CountUp from "@/components/CountUp";
import { fetchJson, useUser } from "@/lib/swr";
import { toast } from "sonner";
import { buzz } from "@/lib/haptics";
import UserAvatar from "@/components/UserAvatar";

interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  itemType: string;
  value: string;
  iconEmoji: string;
  rarity: string;
}

interface Purchase {
  id: string;
  used: boolean;
  shopItemId: string;
  item: ShopItem;
}

const isCosmetic = (i: ShopItem) => i.itemType === "TITLE" || i.itemType === "AVATAR_FRAME";

/** Shelves in the order a player looks at them. */
const SHELVES: { title: string; hint: string; types: string[] }[] = [
  { title: "Хүрээ", hint: "Дараад зүүж үз", types: ["AVATAR_FRAME"] },
  { title: "Цол", hint: "Багийн чансаанд нэрийн чинь доор гарна", types: ["TITLE"] },
  { title: "Хүч", hint: "Өөртөө эсвэл найздаа", types: ["XP_BOOST", "QUEST_REROLL", "BUFF"] },
  { title: "Шоглоом", hint: "Найзынхаа өдрийг жаахан төвөгтэй болго", types: ["DEBUFF"] },
];

const RARITY: Record<string, { mn: string; ring: string }> = {
  COMMON: { mn: "Энгийн", ring: "border-transparent" },
  RARE: { mn: "Ховор", ring: "border-neon-blue" },
  EPIC: { mn: "Гоц", ring: "border-neon-violet" },
  LEGENDARY: { mn: "Домог", ring: "border-neon-gold" },
};

export default function ShopPage() {
  const { user, mutate: mutateUser } = useUser();
  const [items, setItems] = useState<ShopItem[]>([]);
  const [purchased, setPurchased] = useState<Purchase[]>([]);
  const [buying, setBuying] = useState<string | null>(null);
  const [tab, setTab] = useState<"shop" | "inventory">("shop");
  const [picked, setPicked] = useState<ShopItem | null>(null);

  useEffect(() => {
    fetchJson("/api/shop")
      .then((d) => {
        setItems(d.items || []);
        setPurchased(d.purchased || []);
      })
      .catch(() => toast.error("Дэлгүүрийг уншиж чадсангүй"));
  }, []);

  async function handleBuy(itemId: string) {
    setBuying(itemId);
    try {
      const res = await fetch("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopItemId: itemId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Худалдаж авахад алдаа гарлаа");
        return;
      }
      buzz([20, 40, 30]);
      toast.success(`${data.purchase.item.name} чинийх боллоо`);
      setPurchased((prev) => [...prev, data.purchase]);
      mutateUser();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setBuying(null);
    }
  }

  async function handleEquipTitle(purchaseId: string | null, lobbyId: string) {
    try {
      const res = await fetch("/api/shop/equip-title", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseId, lobbyId }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Цол зүүхэд алдаа гарлаа");
        return;
      }
      toast.success(purchaseId ? "Цол зүүлээ" : "Цол тайллаа");
      mutateUser();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  async function handleEquipFrame(purchaseId: string | null) {
    try {
      const res = await fetch("/api/shop/equip-frame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Зүүхэд алдаа гарлаа");
        return;
      }
      toast.success(purchaseId ? "Хүрээ зүүлээ" : "Хүрээ тайллаа");
      mutateUser();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  async function handleUseItem(purchaseId: string, targetUserId: string) {
    try {
      const res = await fetch("/api/shop/use", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseId, targetUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Ашиглахад алдаа гарлаа");
        return;
      }
      toast.success("Ашиглалаа");
      setPurchased((prev) =>
        prev.map((p) => (p.id === purchaseId ? { ...p, used: true } : p))
      );
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  const unusedItems = purchased.filter((p) => !p.used);
  const coins = user?.coins ?? 0;
  const owned = (item: ShopItem) => isCosmetic(item) && purchased.some((p) => p.shopItemId === item.id);
  const byPrice = [...items].sort((a, b) => a.price - b.price);

  const frame = picked?.itemType === "AVATAR_FRAME" ? picked.value : user?.equippedFrameValue;
  const title = picked?.itemType === "TITLE" ? picked.value : null;
  const me = { displayName: user?.displayName ?? "?", avatarUrl: user?.avatarUrl ?? null };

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

      {/* Fitting room: whatever is picked below is worn here first */}
      <CityScene className="flex h-72 flex-col items-center justify-end pb-7 text-center">
        <motion.div key={frame ?? "none"} initial={{ scale: 0.82, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 15 }}>
          <UserAvatar user={me} size={118} linkToProfile={false} frameValue={frame} />
        </motion.div>
        <div className="mt-3 font-display text-xl font-extrabold leading-tight [text-shadow:0_2px_10px_rgba(0,0,0,.6)]">{me.displayName}</div>
        <div className="h-6 text-[15px] font-bold text-[#C8FF3D] [text-shadow:0_1px_6px_rgba(0,0,0,.8)]">
          <AnimatePresence mode="wait">
            {title && (
              <motion.span key={title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="inline-block">
                {title}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </CityScene>

      <div className={`mx-auto max-w-xl px-4 pt-4 ${picked ? "pb-40" : ""}`}>
        <div className="flex gap-2" role="group" aria-label="Дэлгүүрийн хэсэг">
          {([["shop", "Тавиур"], ["inventory", `Цүнх ${unusedItems.length}`]] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                setPicked(null);
              }}
              aria-pressed={tab === id}
              className={`press min-h-11 flex-1 rounded-xl px-4 font-semibold ${tab === id ? "bg-volt text-ink" : "bg-secondary text-secondary-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "shop" &&
          SHELVES.map((shelf) => {
            const list = byPrice.filter((i) => shelf.types.includes(i.itemType));
            if (list.length === 0) return null;
            const frames = shelf.types[0] === "AVATAR_FRAME";
            return (
              <section key={shelf.title} className="mt-8">
                <h2 className="font-display text-xl font-bold leading-tight">{shelf.title}</h2>
                <p className="mb-3 text-sm text-muted-foreground">{shelf.hint}</p>
                <ul className={frames ? "grid grid-cols-3 gap-2 sm:grid-cols-4" : "grid grid-cols-2 gap-2"}>
                  {list.map((item) => {
                    const on = picked?.id === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => {
                            buzz(10);
                            setPicked(on ? null : item);
                          }}
                          aria-pressed={on}
                          className={`press flex h-full w-full rounded-2xl border-2 bg-secondary p-3 ${on ? "border-volt" : (RARITY[item.rarity] ?? RARITY.COMMON).ring} ${item.rarity === "LEGENDARY" ? "foil" : ""} ${frames ? "flex-col items-center gap-2 text-center" : "flex-col items-start gap-1.5 text-left"}`}
                        >
                          {frames ? (
                            <UserAvatar user={me} size={58} linkToProfile={false} frameValue={item.value} />
                          ) : (
                            <span className="text-2xl leading-none" aria-hidden="true">{item.iconEmoji}</span>
                          )}
                          <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{item.name}</span>
                          <span className={`mt-auto inline-flex items-center gap-1 text-[13px] font-bold ${owned(item) ? "text-volt" : coins >= item.price ? "text-neon-gold" : "text-muted-foreground"}`}>
                            {owned(item) ? <><Check size={15} strokeWidth={3} aria-hidden="true" /> Чинийх</> : <><Coins size={15} aria-hidden="true" /> <span className="tnum">{item.price}</span></>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

        {tab === "inventory" &&
          (unusedItems.length === 0 ? (
            <div className="py-14 text-center">
              <Backpack size={42} strokeWidth={1.6} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-muted-foreground">Цүнх хоосон байна. Quest хийж coin цуглуулаад тавиураас сонго.</p>
            </div>
          ) : (
            <ul className="mt-4">
              {unusedItems.map((p) => {
                const type = p.item.itemType;
                const worn = user?.equippedFrameValue === p.item.value;
                return (
                  <li key={p.id} className="flex items-center gap-3.5 border-b border-border py-3.5 last:border-0">
                    {type === "AVATAR_FRAME" ? (
                      <UserAvatar user={me} size={48} linkToProfile={false} frameValue={p.item.value} />
                    ) : (
                      <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-secondary text-2xl" aria-hidden="true">{p.item.iconEmoji}</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight">{p.item.name}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{p.item.description}</span>
                    </span>
                    {type === "TITLE" ? (
                      <EquipTitleButton purchase={p} onEquip={handleEquipTitle} />
                    ) : type === "AVATAR_FRAME" ? (
                      <button onClick={() => handleEquipFrame(worn ? null : p.id)} className={ACTION}>{worn ? "Тайлах" : "Зүүх"}</button>
                    ) : type === "XP_BOOST" ? (
                      <button onClick={() => user && handleUseItem(p.id, user.id)} className={ACTION}>Асаах</button>
                    ) : type === "QUEST_REROLL" ? (
                      <span className="max-w-20 text-right text-[13px] leading-snug text-muted-foreground">Quest дотроос ашиглана</span>
                    ) : (
                      <UseItemButton purchase={p} onUse={handleUseItem} />
                    )}
                  </li>
                );
              })}
            </ul>
          ))}
      </div>

      <AnimatePresence>
        {picked && tab === "shop" && (
          <motion.div
            initial={{ y: 140 }}
            animate={{ y: 0 }}
            exit={{ y: 140 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="fixed inset-x-0 bottom-[calc(3.55rem+env(safe-area-inset-bottom))] z-[60] border-t border-border bg-card px-4 py-3.5"
          >
            <div className="mx-auto flex max-w-xl items-center gap-4">
              <div className="min-w-0 flex-1">
                <div className="font-bold leading-tight">
                  {picked.name} <span className="font-medium text-muted-foreground">{(RARITY[picked.rarity] ?? RARITY.COMMON).mn}</span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{picked.description}</p>
              </div>
              {owned(picked) ? (
                <button onClick={() => { setTab("inventory"); setPicked(null); }} className="btn-game-outline flex-shrink-0">Цүнхнээс</button>
              ) : (
                <button onClick={() => handleBuy(picked.id)} disabled={coins < picked.price || buying === picked.id} className="btn-game btn-gold flex-shrink-0">
                  {coins < picked.price ? `${picked.price - coins} дутуу` : `${picked.price} coin`}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const ACTION = "press min-h-11 flex-shrink-0 rounded-xl bg-secondary px-4 text-sm font-bold";

// Component to pick a lobby to equip a title in
function EquipTitleButton({
  purchase,
  onEquip,
}: {
  purchase: Purchase;
  onEquip: (purchaseId: string | null, lobbyId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lobbies, setLobbies] = useState<any[] | null>(null);
  const { user } = useUser();

  function handleOpen() {
    setOpen(true);
    fetchJson("/api/lobbies")
      .then((d) => setLobbies(d.lobbies || []))
      .catch(() => {
        setOpen(false);
        toast.error("Lobby-нуудыг уншиж чадсангүй");
      });
  }

  return (
    <>
      <button onClick={handleOpen} className={ACTION}>Зүүх</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`${purchase.item.name}: аль багт зүүх вэ?`}>
        {!lobbies ? (
          <div className="skeleton-shimmer h-24 rounded-2xl" />
        ) : lobbies.length === 0 ? (
          <p className="text-muted-foreground">Эхлээд багт нэгдэх хэрэгтэй.</p>
        ) : (
          <ul className="space-y-2">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {lobbies.map((l: any) => {
              const current: string | null =
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                l.members?.find((m: any) => m.userId === user?.id)?.customTitle ?? null;
              const isOn = current === purchase.item.value;
              return (
                <li key={l.id}>
                  <button
                    onClick={() => { onEquip(isOn ? null : purchase.id, l.id); setOpen(false); }}
                    className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-secondary px-4 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{l.name}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">{current ? `Одоо: ${current}` : "Цолгүй"}</span>
                    </span>
                    <span className="text-sm font-bold text-volt">{isOn ? "Тайлах" : "Зүүх"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>
    </>
  );
}

// Component to select target user and use buff/debuff
function UseItemButton({ purchase, onUse }: { purchase: Purchase; onUse: (id: string, target: string) => void }) {
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<any[] | null>(null);
  const { user } = useUser();

  // Same people the server accepts: friends and lobby-mates
  async function handleOpen() {
    if (!user) return;
    setOpen(true);
    try {
      const [fr, lo] = await Promise.all([
        fetchJson("/api/friendships?status=ACCEPTED"),
        fetchJson("/api/lobbies"),
      ]);
      const people = [
        ...(fr.friendships || []).map((f: any) => (f.requester.id === user.id ? f.addressee : f.requester)),
        ...(lo.lobbies || []).flatMap((l: any) => l.members.map((m: any) => m.user)),
      ];
      const byId = new Map(people.filter((p) => p.id !== user.id).map((p) => [p.id, p]));
      setMembers([...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName)));
    } catch {
      setOpen(false);
      toast.error("Хүмүүсийг уншиж чадсангүй");
    }
  }

  return (
    <>
      <button onClick={handleOpen} className={ACTION}>Ашиглах</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`${purchase.item.name}: хэн дээр?`}>
        {!members ? (
          <div className="skeleton-shimmer h-24 rounded-2xl" />
        ) : members.length === 0 ? (
          <p className="text-muted-foreground">Найз эсвэл багийн гишүүн хараахан алга.</p>
        ) : (
          <ul className="space-y-2">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {members.map((m: any) => (
              <li key={m.id}>
                <button
                  onClick={() => { onUse(purchase.id, m.id); setOpen(false); }}
                  className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-secondary px-3 py-2 text-left"
                >
                  <UserAvatar user={m} size={40} linkToProfile={false} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold leading-tight">{m.displayName}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">@{m.username}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}
