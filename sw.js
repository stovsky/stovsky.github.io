// The old Gatsby site installed a service worker at this address (gatsby-plugin-offline)
// that keeps serving a cached copy of the old home page. Browsers check this file for
// updates, find this version, and run it: it deletes the old caches, removes itself,
// and reloads any open tabs so they get the current site from the network.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // The games keep their own saved copies for offline play; leave those alone.
      const games = ["shikaku-", "more-or-less-"];
      await Promise.all(keys.filter((key) => !games.some((g) => key.startsWith(g))).map((key) => caches.delete(key)));
      // Take over open tabs and reload them from the network, then remove this worker.
      await self.clients.claim();
      const windows = await self.clients.matchAll({ type: "window" });
      await Promise.all(windows.map((client) => client.navigate(client.url).catch(() => {})));
      await self.registration.unregister();
    })()
  );
});
