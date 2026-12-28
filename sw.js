/* ATLAS service worker: offline app shell + bounded caches for imagery.
   API data is cached by the app itself in IndexedDB (with timestamps) – /api/* is never cached here. */
const VERSION = "atlas-v1";
const STATIC = `${VERSION}-static`;
const MEDIA = `${VERSION}-media`;
const MEDIA_LIMIT = 500;
const SHELL = ["/", "/earth", "/space", "/discover", "/my-atlas", "/manifest.webmanifest", "/icon.svg", "/data/countries.json", "/data/places.json", "/img/earth-blue-marble.jpg", "/img/earth-topology.png", "/img/night-sky.png"];
const MEDIA_HOSTS = ["gibs.earthdata.nasa.gov", "upload.wikimedia.org", "thumb.wikimedia.org", "images-assets.nasa.gov", "flagcdn.com", "assets.science.nasa.gov", "www.nasa.gov", "earthobservatory.nasa.gov"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length > MEDIA_LIMIT) await Promise.all(keys.slice(0, keys.length - MEDIA_LIMIT).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/")) return;
    if (req.mode === "navigate") {
      event.respondWith(
        fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(STATIC).then((c) => c.put(req, copy));
            return res;
          })
          .catch(async () => (await caches.match(req)) || (await caches.match("/")) || Response.error()),
      );
      return;
    }
    if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/img/") || url.pathname.startsWith("/data/")) {
      event.respondWith(
        caches.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
              return res;
            }),
        ),
      );
    }
    return;
  }

  if (MEDIA_HOSTS.includes(url.hostname) && req.destination === "image") {
    event.respondWith(
      caches.open(MEDIA).then(async (cache) => {
        const hit = await cache.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === "opaque")) {
              cache.put(req, res.clone());
              trim(cache);
            }
            return res;
          })
          .catch(() => hit);
        return hit || net;
      }),
    );
  }
});
