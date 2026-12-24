"use client";

import Pusher from "pusher-js";

let _client: Pusher | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** True while news arrive by themselves. Otherwise pages have to ask the server now and then. */
export const isLive = () => _client?.connection.state === "connected";
export function onLiveChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getPusherClient(): Pusher | null {
  if (_client) return _client;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return null;

  _client = new Pusher(key, {
    cluster,
    authEndpoint: "/api/pusher/auth",
    forceTLS: true,
  });
  _client.connection.bind("state_change", changed);
  return _client;
}

export function userChannelName(userId: string): string {
  return `private-user-${userId}`;
}

export function matchChannelName(matchId: string): string {
  return `private-match-${matchId}`;
}

export function lobbyChannelName(lobbyId: string): string {
  return `private-lobby-${lobbyId}`;
}

export function disconnectPusher() {
  if (_client) {
    _client.disconnect();
    _client = null;
    changed();
  }
}
