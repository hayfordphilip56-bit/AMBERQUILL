/* Amberquill offline helper (service worker).
   Keeps a copy of the shop on the phone so the app still opens and stays open on weak or no internet.
   - Pages: try the internet first (so updates arrive), fall back to the saved copy if it's slow or down.
   - Images, styles and scripts: use the saved copy, refresh it in the background.
   - version.json: always from the internet (used by the "New update available" prompt). */

const CACHE = "amberquill-v1";
const SHELL = [
    "/",
    "/manifest.webmanifest",
    "/brand/quill-small.png",
    "/brand/quill.png",
    "/brand/wordmark.png",
    "/icons/icon-192.png"
];
const PAGE_TIMEOUT = 4000; // after this long on a slow connection, open the saved copy instead

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

function timeout(ms) {
    return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function pageRequest(request) {
    const cache = await caches.open(CACHE);
    const network = fetch(request).then(response => {
        if (response.ok) cache.put("/", response.clone());
        return response;
    });
    try {
        return await Promise.race([network, timeout(PAGE_TIMEOUT)]);
    } catch {
        const saved = await cache.match("/");
        if (saved) {
            network.catch(() => {}); // let the slow download finish in the background for next time
            return saved;
        }
        return network; // nothing saved yet: keep waiting for the internet
    }
}

async function fileRequest(request) {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request);
    const network = fetch(request)
        .then(response => {
            if (response.ok && response.type !== "opaque") cache.put(request, response.clone());
            return response;
        })
        .catch(() => saved);
    return saved || network;
}

self.addEventListener("fetch", event => {
    const { request } = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;          // fonts, photos from other sites: leave alone
    if (url.pathname.startsWith("/_vercel/")) return;          // visitor stats
    if (url.pathname === "/version.json") return;              // update check must be live
    if (url.pathname.startsWith("/api/")) return;              // reviews, feedback and the owner dashboard are always live

    if (request.mode === "navigate") {
        event.respondWith(pageRequest(request));
    } else if (/\.(js|css|png|jpe?g|svg|webp|gif|woff2?|json|webmanifest)$/.test(url.pathname)) {
        event.respondWith(fileRequest(request));
    }
});
