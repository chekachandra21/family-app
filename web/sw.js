const CACHE_NAME = "keluarga-v10";
const SHELL_FILES = [
    "./",
    "./index.html",
    "./tugas.html",
    "./style.css",
    "./routine-chores.js",
    "./app.js",
    "./tugas.js",
    "./manifest.webmanifest",
    "./icon.svg",
];

self.addEventListener("install", (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES))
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
    e.respondWith(
        caches.match(e.request).then((cached) => {
            return (
                cached ||
                fetch(e.request)
                    .then((res) => {
                        if (e.request.method === "GET" && res.ok) {
                            const copy = res.clone();
                            caches
                                .open(CACHE_NAME)
                                .then((c) => c.put(e.request, copy));
                        }
                        return res;
                    })
                    .catch(() => caches.match("./index.html"))
            );
        })
    );
});
