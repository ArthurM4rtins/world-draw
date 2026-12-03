const CACHE = "world-draw-v6";
const ASSETS =
[
    "/",
    "/login",
    "/editor",
    "/style.css",
    "/api.js",
    "/login.js",
    "/lista.js",
    "/editor.js",
    "/manifest.json",
    "/icon.svg",
    "/icon-192.png",
    "/icon-512.png"
];

self.addEventListener("install", function (e)
{
    e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }));
    self.skipWaiting();
});

self.addEventListener("activate", function (e)
{
    e.waitUntil(
        caches.keys().then(function (chaves)
        {
            return Promise.all(chaves.filter(function (k) { return k !== CACHE; })
                                     .map(function (k) { return caches.delete(k); }));
        })
    );
    self.clients.claim();
});

// rede primeiro (p/ pegar versao nova), cache so se estiver offline.
// API nunca passa pelo cache: dados e login sao sempre ao vivo.
self.addEventListener("fetch", function (e)
{
    const url = new URL(e.request.url);
    if (e.request.method !== "GET") return;
    if (url.origin !== location.origin) return;
    if (url.pathname.indexOf("/api/") === 0) return;

    e.respondWith(
        fetch(e.request).then(function (r)
        {
            if (r.ok)
            {
                const copia = r.clone();
                caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
            }
            return r;
        }).catch(function ()
        {
            return caches.match(e.request, { ignoreSearch: true });
        })
    );
});
