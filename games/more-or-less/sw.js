// Keeps More or Less playable without a connection (on the subway, say).
// On install it saves every file the page needs. Pages and files come from the
// network when it answers quickly, and from the saved copy when it doesn't.
// When you change the list of files below, bump VERSION.
const VERSION = "more-or-less-v10";
const FILES = [
  "/games/more-or-less/",
  "/games/more-or-less/mol.js",
  "/games/more-or-less/data.js",
  "/games/more-or-less/mol.css",
  "/styles.css",
  "/menu.js",
  "/fonts/young-serif-400-latin.woff2",
  "/fonts/young-serif-400-latin-ext.woff2",
  "/fonts/figtree-latin.woff2",
  "/fonts/figtree-latin-ext.woff2",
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

// Network first, so anyone with signal always gets the latest version (and the
// saved copy is refreshed as they play). If the network fails or hasn't answered
// within a couple of seconds, as on the subway, the saved copy is used instead.
const WAIT_MS = 2500;
// Once the network has failed or timed out, skip the wait for the next 30 seconds,
// so a page with several files doesn't pause 2.5 seconds for each of them.
const SLOW_FOR_MS = 30000;
let slowUntil = 0;
const PAGE = "/games/more-or-less/";

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  const isPage = request.mode === "navigate";
  const key = isPage ? PAGE : request;
  // "no-cache" checks with the server each time (a tiny request when nothing changed),
  // so a page the browser downloaded minutes ago isn't reused after an update.
  const fromNetwork = fetch(isPage ? request.url : request, { cache: "no-cache" }).then(async (response) => {
    slowUntil = 0; // the network answered, so it's back
    if (response.ok) {
      const cache = await caches.open(VERSION);
      await cache.put(key, response.clone());
    }
    return response;
  });
  // Keep the worker alive until the saved copy is updated, even if the saved copy answered first.
  event.waitUntil(fromNetwork.catch(() => {}));

  event.respondWith(
    (async () => {
      const wait = Date.now() < slowUntil ? 0 : WAIT_MS;
      const tooSlow = new Promise((resolve) => setTimeout(resolve, wait));
      try {
        const response = await Promise.race([fromNetwork, tooSlow]);
        if (response) return response;
      } catch {}
      slowUntil = Date.now() + SLOW_FOR_MS;
      // Offline or slow. ignoreSearch: the page asks for /styles.css?v=3 and the saved copy may be /styles.css.
      const cache = await caches.open(VERSION);
      const saved = await cache.match(key, { ignoreSearch: true });
      if (saved) return saved;
      try {
        return await fromNetwork;
      } catch {
        return Response.error();
      }
    })()
  );
});
