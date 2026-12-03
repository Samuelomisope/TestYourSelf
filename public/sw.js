// UniLib service worker: keeps the app installable and shows a friendly page when offline.
// It never caches API calls, other websites, or HTML pages, so users always get the latest version.
// Only caches this file created ("unilib-v…") are ever cleaned up. Students' offline library files live in
// "ty-offline-files-v1" and must never be touched here.
const VERSION = "unilib-v1";
const STATIC = `${VERSION}-static`;
const OFFLINE_URL = "/offline.html";
const SHELL_URL = "/__app-shell"; // the app's own page, kept so UniLib can open with no internet

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, "/icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("unilib-v") && !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API and third parties go straight to the network

  // Page loads: network first, offline page if the network is down.
  // Offline, the app opens from its saved page so students can still reach their offline library files.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const type = res.headers.get("content-type") || "";
          if (res.ok && type.includes("text/html")) {
            const copy = res.clone();
            caches.open(STATIC).then((c) => c.put(SHELL_URL, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(SHELL_URL)) || caches.match(OFFLINE_URL))
    );
    return;
  }

  // Built JS/CSS/fonts have hashed file names, so they are safe to keep for faster repeat loads.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req, { ignoreVary: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
    );
  }
});

// The page sends the list of app files it has loaded so they are kept for offline use, even on the very first
// visit (before this worker was in control of the page).
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(STATIC).then((cache) =>
      Promise.all(
        data.urls.map(async (u) => {
          try {
            const url = new URL(u, self.location.origin);
            if (url.origin !== self.location.origin || !url.pathname.startsWith("/assets/")) return;
            if (await cache.match(url.href, { ignoreVary: true })) return;
            const res = await fetch(url.href);
            if (res.ok) await cache.put(url.href, res);
          } catch {
            /* best effort */
          }
        })
      )
    )
  );
});

// ---- Push notifications ----
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* ignore malformed */ }
  const title = data.title || "UniLib";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag || undefined,
      data: { url: typeof data.url === "string" && data.url.startsWith("/") && !data.url.startsWith("//") ? data.url : "/home" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/home", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          if ("navigate" in c) c.navigate(target).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
