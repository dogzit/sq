/// <reference lib="webworker" />

// IMPORTANT: bump this on every deploy that ships breaking client changes.
const CACHE_NAME = "sidequest-v4";
const OFFLINE_URL = "/offline";

const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/manifest.json",
];

// Install — precache essential assets + take over immediately
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

// Activate — delete ALL previous caches, claim clients
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
      );
      // Open pages see `controllerchange` and reload themselves (see app/layout.tsx)
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

// Fetch — network-first for everything except a small whitelist of static assets
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Same-origin only
  if (url.origin !== self.location.origin) return;

  // Navigation — network first, offline fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        async () =>
          (await caches.match(OFFLINE_URL)) ||
          new Response(
            '<html><body style="background:#0a0a0f;color:#7C5CFF;display:flex;align-items:center;justify-content:center;height:100vh;font-family:system-ui"><div style="text-align:center"><h1>Offline</h1><p>Check your connection</p></div></body></html>',
            { headers: { "Content-Type": "text/html" } },
          ),
      ),
    );
    return;
  }

  // Never cache Next.js build artifacts — they get new content-hashed URLs every deploy,
  // but caching them aggressively risks stale bundles across deploys.
  if (
    url.pathname.startsWith("/_next/") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".map")
  ) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Static images / fonts / manifest — stale-while-revalidate
  if (/\.(png|jpg|jpeg|svg|gif|webp|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const network = fetch(event.request)
          .then((res) => {
            if (res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
    return;
  }

  // API and everything else — network only
  event.respondWith(fetch(event.request));
});

// Push notifications
self.addEventListener("push", (event) => {
  const data = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(data.title || "SideQuest", {
      body: data.body || "You have a new quest!",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-96.png",
      vibrate: [100, 50, 100],
      data: { url: data.url || "/dashboard" },
      actions: [
        { action: "open", title: "Open" },
        { action: "dismiss", title: "Dismiss" },
      ],
    }),
  );
});

// Notification click
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;
  const url = event.notification.data?.url || "/dashboard";
  event.waitUntil(
    (async () => {
      const target = new URL(url, self.location.origin);
      const clients = await self.clients.matchAll({ type: "window" });
      const open = clients.find((c) => new URL(c.url).pathname === target.pathname) || clients[0];
      if (!open) return self.clients.openWindow(target.href);
      await open.focus();
      if (new URL(open.url).pathname !== target.pathname) {
        // navigate() rejects for a page this worker does not control yet
        await open.navigate(target.href).catch(() => self.clients.openWindow(target.href));
      }
    })(),
  );
});

// Periodic background sync (for future quest refresh)
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "refresh-quests") {
    event.waitUntil(
      fetch("/api/quests")
        .then((r) => r.json())
        .catch(() => {}),
    );
  }
});
