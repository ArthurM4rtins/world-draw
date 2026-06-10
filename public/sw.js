const CACHE = "world-draw-v4";
const ASSETS =
[
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.json",
    "./icon.svg",
    "./icon-192.png",
    "./icon-512.png"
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

self.addEventListener("fetch", function (e)
{
    // nao intercepta o websocket / socket.io
    if (e.request.url.indexOf("/socket.io/") !== -1) return;

    e.respondWith(
        caches.match(e.request).then(function (r)
        {
            return r || fetch(e.request);
        })
    );
});
