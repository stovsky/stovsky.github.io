// Keeps More or Less playable without a connection (on the subway, say).
// On install it saves every file the page needs; after that, the page and its files
// come from that saved copy first, so the game opens instantly with or without signal.
// When you change any of the files below, bump VERSION: browsers notice the new worker,
// save the new files in the background, and use them from the next visit on.
const VERSION = "more-or-less-v4";
const FILES = [
  "/games/more-or-less/",
  "/games/more-or-less/mol.js",
  "/games/more-or-less/data.js",
  "/games/more-or-less/mol.css",
  "/styles.css",
  "/fonts/schibsted-grotesk.woff2",
  "/fonts/schibsted-grotesk-italic.woff2",
  "/assets/favicon.svg",
  "/assets/favicon-48.png",
  "/assets/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // "reload" skips the browser's HTTP cache, so the saved copy is the current one.
      await cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" })));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith("more-or-less-") && key !== VERSION).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      // Any address for the page itself (with or without index.html or a ?query) gets the saved page.
      const isPage = request.mode === "navigate";
      // ignoreSearch: the page asks for /styles.css?v=2 and the saved copy is /styles.css.
      const saved = await cache.match(isPage ? "/games/more-or-less/" : request, { ignoreSearch: true });
      if (saved) return saved;
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        return saved || Response.error();
      }
    })()
  );
});
