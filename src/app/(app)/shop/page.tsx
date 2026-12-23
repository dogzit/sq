"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/TopBar";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import { fetchJson, useUser } from "@/lib/swr";
import { toast } from "sonner";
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

const typeConfig: Record<string, { label: string; color: string; bg: string }> = {
  TITLE: { label: "Title", color: "text-neon-purple", bg: "bg-neon-purple/10" },
  BUFF: { label: "Buff", color: "text-neon-green", bg: "bg-neon-green/10" },
  DEBUFF: { label: "Debuff", color: "text-neon-red", bg: "bg-neon-red/10" },
  XP_BOOST: { label: "XP Boost", color: "text-neon-blue", bg: "bg-neon-blue/10" },
  QUEST_REROLL: { label: "Reroll", color: "text-neon-orange", bg: "bg-neon-orange/10" },
  AVATAR_FRAME: { label: "Frame", color: "text-neon-gold", bg: "bg-neon-gold/10" },
};

const rarityConfig: Record<string, { label: string; border: string; glow: string }> = {
  COMMON: { label: "", border: "border-border", glow: "" },
  RARE: { label: "Rare", border: "border-neon-blue/40", glow: "" },
  EPIC: { label: "Epic", border: "border-neon-purple/50", glow: "shadow-[0_0_12px_rgba(124,92,255,0.15)]" },
  LEGENDARY: { label: "Legendary", border: "border-neon-gold/50", glow: "shadow-[0_0_16px_rgba(255,200,50,0.2)]" },
};

const rarityTextColor: Record<string, string> = {
  COMMON: "text-muted-foreground",
  RARE: "text-neon-blue",
  EPIC: "text-neon-purple",
  LEGENDARY: "text-neon-gold",
};

export default function ShopPage() {
  const { user, mutate: mutateUser } = useUser();
  const [items, setItems] = useState<ShopItem[]>([]);
  const [purchased, setPurchased] = useState<Purchase[]>([]);
  const [buying, setBuying] = useState<string | null>(null);
  const [tab, setTab] = useState<"shop" | "inventory">("shop");
  const [filter, setFilter] = useState<string>("ALL");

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
      toast.success("Амжилттай худалдаж авлаа!");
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
        toast.error(d.error || "Title тавихад алдаа гарлаа");
        return;
      }
      toast.success(purchaseId ? "Title амжилттай тавигдлаа!" : "Title тайлагдлаа");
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
      toast.success(purchaseId ? "Frame зүүлээ!" : "Frame тайлагдлаа");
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
      toast.success("Амжилттай ашиглагдлаа!");
      setPurchased((prev) =>
        prev.map((p) => (p.id === purchaseId ? { ...p, used: true } : p))
      );
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  const unusedItems = purchased.filter((p) => !p.used);
  const itemTypes = ["ALL", ...new Set(items.map((i) => i.itemType))];
  const coins = user?.coins ?? 0;

  // Show items the user can act on first: affordable & not yet owned → can't
  // afford yet → already owned. Within each bucket keep cheapest first so the
  // next achievable goal is visible.
  const sortedItems = [...items].sort((a, b) => {
    const ownedA =
      (a.itemType === "TITLE" || a.itemType === "AVATAR_FRAME") &&
      purchased.some((p) => p.shopItemId === a.id);
    const ownedB =
      (b.itemType === "TITLE" || b.itemType === "AVATAR_FRAME") &&
      purchased.some((p) => p.shopItemId === b.id);
    const rankA = ownedA ? 2 : coins >= a.price ? 0 : 1;
    const rankB = ownedB ? 2 : coins >= b.price ? 0 : 1;
    if (rankA !== rankB) return rankA - rankB;
    return a.price - b.price;
  });

  const filteredItems =
    filter === "ALL" ? sortedItems : sortedItems.filter((i) => i.itemType === filter);

  return (
    <>
      <TopBar title="Shop" showBack />

      <AnimatedList className="px-4 py-4 space-y-4 max-w-2xl mx-auto pb-24">
        {/* Coin Balance */}
        <AnimatedItem>
          <div className="game-card p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Таны Coin</div>
              <div className="font-mono text-2xl font-bold text-neon-gold">{user?.coins ?? 0}</div>
            </div>
            <div className="text-3xl">🪙</div>
          </div>
        </AnimatedItem>

        {/* Tabs */}
        <AnimatedItem>
          <div className="flex border-b border-border">
            <button
              onClick={() => setTab("shop")}
              className={`flex-1 py-3 text-sm font-medium transition-all ${
                tab === "shop" ? "text-neon-purple border-b-2 border-neon-purple" : "text-muted-foreground"
              }`}
            >
              Дэлгүүр ({items.length})
            </button>
            <button
              onClick={() => setTab("inventory")}
              className={`flex-1 py-3 text-sm font-medium transition-all ${
                tab === "inventory" ? "text-neon-purple border-b-2 border-neon-purple" : "text-muted-foreground"
              }`}
            >
              Inventory ({unusedItems.length})
            </button>
          </div>
        </AnimatedItem>

        {/* Shop Tab */}
        {tab === "shop" && (
          <>
            {/* Type Filter */}
            <AnimatedItem>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {itemTypes.map((type) => (
                  <button
                    key={type}
                    onClick={() => setFilter(type)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                      filter === type
                        ? "bg-neon-purple text-white"
                        : "bg-secondary text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {type === "ALL" ? "All" : typeConfig[type]?.label || type}
                  </button>
                ))}
              </div>
            </AnimatedItem>

            <AnimatedItem>
              <div className="space-y-2">
                {filteredItems.length === 0 ? (
                  <div className="game-card p-8 text-center text-sm text-muted-foreground">
                    Дэлгүүр хоосон байна
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const tc = typeConfig[item.itemType] || typeConfig.TITLE;
                    const rc = rarityConfig[item.rarity] || rarityConfig.COMMON;
                    const canAfford = (user?.coins ?? 0) >= item.price;
                    const alreadyOwned = (item.itemType === "TITLE" || item.itemType === "AVATAR_FRAME")
                      && purchased.some((p) => p.shopItemId === item.id);

                    const isFramePreview = item.itemType === "AVATAR_FRAME";

                    return (
                      <div key={item.id} className={`game-card p-4 ${rc.border} ${rc.glow}`}>
                        <div className="flex items-start gap-3">
                          {isFramePreview ? (
                            <div className="flex-shrink-0">
                              <UserAvatar
                                user={{
                                  displayName: user?.displayName ?? "?",
                                  avatarUrl: user?.avatarUrl ?? null,
                                }}
                                size={52}
                                linkToProfile={false}
                                frameValue={item.value}
                              />
                            </div>
                          ) : (
                            <div className="text-3xl flex-shrink-0">{item.iconEmoji}</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h3 className="text-sm font-semibold">{item.name}</h3>
                              <span className={`pill ${tc.bg} ${tc.color}`}>{tc.label}</span>
                              {item.rarity !== "COMMON" && (
                                <span className={`text-[10px] font-bold ${rarityTextColor[item.rarity]}`}>
                                  {rc.label}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mb-3">{item.description}</p>
                            <div className="flex items-center justify-between">
                              <span className="pill bg-neon-gold/10 text-neon-gold font-mono">
                                🪙 {item.price}
                              </span>
                              {alreadyOwned ? (
                                <span className="text-xs text-neon-green font-medium">Авсан</span>
                              ) : (
                                <button
                                  onClick={() => handleBuy(item.id)}
                                  disabled={!canAfford || buying === item.id}
                                  className={`text-xs py-2 px-4 rounded-xl font-semibold transition-colors ${
                                    canAfford
                                      ? "bg-neon-purple text-white hover:bg-neon-purple/80"
                                      : "bg-secondary text-muted-foreground cursor-not-allowed"
                                  }`}
                                >
                                  {buying === item.id ? "..." : canAfford ? "Худалдаж авах" : "Coin хүрэхгүй"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </AnimatedItem>
          </>
        )}

        {/* Inventory Tab */}
        {tab === "inventory" && (
          <AnimatedItem>
            <div className="space-y-2">
              {unusedItems.length === 0 ? (
                <div className="game-card p-8 text-center">
                  <div className="text-3xl mb-2">🎒</div>
                  <div className="text-sm text-muted-foreground">Inventory хоосон</div>
                </div>
              ) : (
                unusedItems.map((p) => {
                  const tc = typeConfig[p.item.itemType] || typeConfig.TITLE;
                  const isTitle = p.item.itemType === "TITLE";
                  const isFrame = p.item.itemType === "AVATAR_FRAME";
                  const isSelfBuff = p.item.itemType === "XP_BOOST";
                  const isReroll = p.item.itemType === "QUEST_REROLL";

                  return (
                    <div key={p.id} className="game-card p-4">
                      <div className="flex items-center gap-3">
                        {isFrame ? (
                          <div className="flex-shrink-0">
                            <UserAvatar
                              user={{
                                displayName: user?.displayName ?? "?",
                                avatarUrl: user?.avatarUrl ?? null,
                              }}
                              size={44}
                              linkToProfile={false}
                              frameValue={p.item.value}
                            />
                          </div>
                        ) : (
                          <div className="text-2xl flex-shrink-0">{p.item.iconEmoji}</div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{p.item.name}</span>
                            <span className={`pill ${tc.bg} ${tc.color}`}>{tc.label}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">{p.item.description}</p>
                        </div>
                        {isTitle ? (
                          <EquipTitleButton purchase={p} onEquip={handleEquipTitle} />
                        ) : isFrame ? (
                          (() => {
                            const isEquipped = user?.equippedFrameValue === p.item.value;
                            return (
                              <button
                                onClick={() => handleEquipFrame(isEquipped ? null : p.id)}
                                className={`text-xs py-2 px-3 rounded-xl font-semibold transition-colors ${
                                  isEquipped
                                    ? "bg-neon-green/15 text-neon-green hover:bg-neon-green/25"
                                    : "bg-neon-gold/10 text-neon-gold hover:bg-neon-gold/20"
                                }`}
                              >
                                {isEquipped ? "Тайлах" : "Зүүх"}
                              </button>
                            );
                          })()
                        ) : isSelfBuff ? (
                          <button
                            onClick={() => user && handleUseItem(p.id, user.id)}
                            className="text-xs py-2 px-3 rounded-xl bg-neon-blue/10 text-neon-blue font-semibold hover:bg-neon-blue/20 transition-colors"
                          >
                            Идэвхжүүлэх
                          </button>
                        ) : isReroll ? (
                          <span className="text-xs text-muted-foreground">Quest-д ашиглана</span>
                        ) : (
                          <UseItemButton purchase={p} onUse={handleUseItem} />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </AnimatedItem>
        )}
      </AnimatedList>
    </>
  );
}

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

  if (!open) {
    return (
      <button
        onClick={handleOpen}
        className="text-xs py-2 px-3 rounded-xl bg-neon-purple/10 text-neon-purple font-semibold hover:bg-neon-purple/20 transition-colors"
      >
        Зүүх
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      onClick={() => setOpen(false)}
    >
      <div className="game-card p-5 w-full max-w-sm space-y-3 max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-sm font-bold">
          {purchase.item.iconEmoji} {purchase.item.name} — Аль lobby-д?
        </h3>
        {!lobbies ? (
          <div className="text-sm text-muted-foreground text-center py-4">Loading...</div>
        ) : lobbies.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-4">
            Та эхлээд lobby-д нэгдэх хэрэгтэй
          </div>
        ) : (
          <div className="space-y-1.5">
            {lobbies.map((l: any) => {
              const current: string | null =
                l.members?.find((m: any) => m.userId === user?.id)?.customTitle ?? null;
              const isOn = current === purchase.item.value;
              return (
              <button
                key={l.id}
                onClick={() => { onEquip(isOn ? null : purchase.id, l.id); setOpen(false); }}
                className="w-full game-card p-3 flex items-center gap-3 hover:ring-1 hover:ring-neon-purple/40 transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-neon-purple/15 flex items-center justify-center text-xs font-bold text-neon-purple">
                  {l.name?.[0] || "?"}
                </div>
                <div className="text-left">
                  <div className="text-sm font-medium">{l.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {current ? `Одоо: ${current}` : "Title зүүгээгүй"}
                  </div>
                </div>
                <span className={`ml-auto text-xs font-semibold ${isOn ? "text-neon-green" : "text-neon-purple"}`}>
                  {isOn ? "Тайлах" : "Зүүх"}
                </span>
              </button>
              );
            })}
          </div>
        )}
        <button onClick={() => setOpen(false)} className="btn-game-outline w-full text-sm">Цуцлах</button>
      </div>
    </div>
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

  if (!open) {
    return (
      <button
        onClick={handleOpen}
        className={`text-xs py-2 px-3 rounded-xl font-semibold transition-colors ${
          purchase.item.itemType === "BUFF"
            ? "bg-neon-green/10 text-neon-green hover:bg-neon-green/20"
            : "bg-neon-red/10 text-neon-red hover:bg-neon-red/20"
        }`}
      >
        Ашиглах
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4" onClick={() => setOpen(false)}>
      <div className="game-card p-5 w-full max-w-sm space-y-3 max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-sm font-bold">
          {purchase.item.iconEmoji} {purchase.item.name} — Хэн дээр?
        </h3>
        {!members ? (
          <div className="text-sm text-muted-foreground text-center py-4">Loading...</div>
        ) : members.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-4">
            Найз эсвэл lobby-ийн гишүүн алга
          </div>
        ) : (
          <div className="space-y-1.5">
            {members.map((m: any) => (
              <button
                key={m.id}
                onClick={() => { onUse(purchase.id, m.id); setOpen(false); }}
                className="w-full game-card p-3 flex items-center gap-3 hover:ring-1 hover:ring-neon-purple/40 transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-neon-purple/15 flex items-center justify-center text-xs font-bold text-neon-purple">
                  {m.displayName?.[0] || "?"}
                </div>
                <div className="text-left">
                  <div className="text-sm font-medium">{m.displayName}</div>
                  <div className="text-xs text-muted-foreground">@{m.username}</div>
                </div>
              </button>
            ))}
          </div>
        )}
        <button onClick={() => setOpen(false)} className="btn-game-outline w-full text-sm">Цуцлах</button>
      </div>
    </div>
  );
}
