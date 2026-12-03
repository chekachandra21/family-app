const CACHE_NAME = "keluarga-v20";
const SHELL_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./learn-game.js",
    "./manifest.webmanifest",
    "./icon.svg",
];

self.addEventListener("install", (e) => {
    // cache: "reload" agar tidak mengambil file lama dari HTTP cache browser
    e.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) =>
                cache.addAll(
                    SHELL_FILES.map((u) => new Request(u, { cache: "reload" }))
                )
            )
    );
    self.skipWaiting();
});

self.addEventListener("activate", (e) => {
    e.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((k) => k !== CACHE_NAME)
                        .map((k) => caches.delete(k))
                )
            )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (e) => {
    const url = new URL(e.request.url);
    if (
        url.pathname.startsWith("/api/") ||
        url.hostname.endsWith("supabase.co")
    ) {
        return;
    }
    if (e.request.method !== "GET") return;

    // Network-first: selalu ambil versi terbaru, cache hanya untuk offline
    e.respondWith(
        fetch(e.request, { cache: "no-cache" })
            .then((res) => {
                if (res.ok && url.origin === self.location.origin) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
                }
                return res;
            })
            .catch(() =>
                caches
                    .match(e.request)
                    .then((cached) => cached || caches.match("./index.html"))
            )
    );
});
