const cacheName = "awee-hub-v3-1";
const shell = [
  "./",
  "./index.html",
  "./assets/avatar.jpg",
  "./assets/posters/3.webp",
  "./assets/thumbs/7.webp",
  "./css/style.css",
  "./js/icons.js",
  "./data/catalog.js",
  "./js/catalog.js",
  "./data/pt.js",
  "./js/app.js",
  "./js/player.js",
  "./js/community.js", "./js/publish.js",
  "./data/config.js",
  "./manifest.webmanifest",
];
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("awee-hub-") && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (event) => {
  const u = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    u.origin !== location.origin ||
    /\.(mp4|mp3|webm)$/i.test(u.pathname)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const res = await fetch(event.request, {cache: "no-cache"});
        if (res.ok) await cache.put(event.request, res.clone());
        return res;
      } catch {
        return (
          (await cache.match(event.request)) ||
          (event.request.mode === "navigate"
            ? await cache.match("./index.html")
            : undefined) ||
          Response.error()
        );
      }
    })(),
  );
});
