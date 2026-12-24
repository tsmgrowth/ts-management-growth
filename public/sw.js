// Minimal service worker. It exists only to satisfy "installable" criteria on Chrome/Android and let a
// repeat visit load slightly faster from cache — deliberately NOT an offline-first/aggressive-cache
// setup, since this is an app showing live account/payroll/client data that must never show stale
// content. Network-first: always try the real network, only fall back to a cached copy if the network
// request fails outright (e.g. briefly offline).
const CACHE = "tsmg-shell-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
