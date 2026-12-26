"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { mutate } from "swr";
import { toast } from "sonner";
import HitOverlay, { type Hit } from "@/components/boss/HitOverlay";
import { fetchJson, useNotifications, useUser, type BossBattle } from "@/lib/swr";
import { disconnectPusher, getPusherClient, userChannelName } from "@/lib/pusher-client";

interface IncomingNotif {
  id: string;
  type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  read?: boolean;
}

/** Approvals up to this moment were already celebrated on this device. */
const SEEN_KEY = "boss:hits-seen";
/** Older approvals are history. Playing them would feel random. */
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

const num = (v: unknown) => (typeof v === "number" ? v : 0);

/**
 * Mount once at app shell. Subscribes the logged-in user to their personal
 * Pusher channel and pops a toast + revalidates the notification cache on each event.
 * An approved lobby quest plays the hit on the boss, live or at the next visit.
 */
export default function RealtimeProvider() {
  const { user } = useUser();
  const { notifications } = useNotifications();
  const [show, setShow] = useState<{ hit: Hit; battle: BossBattle } | null>(null);
  const busy = useRef(false);

  const celebrate = useCallback(async (list: IncomingNotif[]) => {
    const seen = Number(localStorage.getItem(SEEN_KEY) ?? 0);
    const fresh = list.filter((n) => {
      const at = new Date(n.createdAt).getTime();
      return !n.read && n.type === "submission_approved" && n.metadata?.lobbyId && at > seen && Date.now() - at < MAX_AGE_MS;
    });
    if (fresh.length === 0 || busy.current) return;
    busy.current = true;

    // Approvals of one lobby play as a single hit
    const lobbyId = String(fresh[0].metadata!.lobbyId);
    const hits = fresh.filter((n) => n.metadata!.lobbyId === lobbyId);
    localStorage.setItem(SEEN_KEY, String(Math.max(...fresh.map((n) => new Date(n.createdAt).getTime()))));
    try {
      const { battle } = await fetchJson(`/api/boss?lobbyId=${lobbyId}`);
      if (!battle) throw new Error("no battle");
      setShow({
        battle,
        hit: {
          quests: hits.length,
          damage: hits.reduce((s, n) => s + num(n.metadata!.damage), 0),
          xp: hits.reduce((s, n) => s + num(n.metadata!.xpAwarded), 0),
          coins: hits.reduce((s, n) => s + num(n.metadata!.coinsAwarded), 0),
          windows: hits.filter((n) => n.metadata!.window).length,
        },
      });
    } catch {
      busy.current = false;
    }
  }, []);

  const close = useCallback(() => {
    setShow(null);
    busy.current = false;
    mutate((key) => typeof key === "string" && (key.startsWith("/api/boss") || key.startsWith("/api/quests") || key === "/api/auth/me"));
  }, []);

  // Approvals that arrived while the app was closed
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the fetch in celebrate()
    if (notifications.length > 0) celebrate(notifications);
  }, [notifications, celebrate]);

  useEffect(() => {
    if (!user?.id) {
      disconnectPusher();
      return;
    }
    const client = getPusherClient();
    if (!client) return; // Pusher not configured — silently degrade to polling

    const channel = client.subscribe(userChannelName(user.id));

    const onNotif = (n: IncomingNotif) => {
      mutate("/api/notifications");
      // Something for two happened: the open page shows it at once
      if (n.type.startsWith("pair_") || n.metadata?.questId) mutate("/api/pair");
      if (n.type.startsWith("secret_")) mutate((key) => typeof key === "string" && /^\/api\/(secret|lobbies)/.test(key));
      if (n.metadata?.eventId || n.metadata?.questId) mutate("/api/event");
      if (n.metadata?.window || n.type.startsWith("city_")) mutate("/api/city");
      if (n.type === "submission_approved" && n.metadata?.lobbyId) celebrate([n]);
      else toast.message(n.title, { description: n.body });
    };
    const onCoins = () => mutate("/api/auth/me");

    // The connection was gone for a while, for example in a pocket: get what came in between
    let wasLive = client.connection.state === "connected";
    const onState = ({ current }: { current: string }) => {
      if (current !== "connected") return;
      if (wasLive) mutate("/api/notifications");
      wasLive = true;
    };

    channel.bind("notification:new", onNotif);
    channel.bind("coins:changed", onCoins);
    client.connection.bind("state_change", onState);

    return () => {
      client.connection.unbind("state_change", onState);
      channel.unbind("notification:new", onNotif);
      channel.unbind("coins:changed", onCoins);
      client.unsubscribe(userChannelName(user.id));
    };
  }, [user?.id, celebrate]);

  return (
    <AnimatePresence>
      {show && user && <HitOverlay key="hit" hit={show.hit} battle={show.battle} user={user} onClose={close} />}
    </AnimatePresence>
  );
}
