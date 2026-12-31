/* Amberquill offline helper (service worker).
   Keeps a copy of the shop on the phone so the app still opens and stays open on weak or no internet.
   - Pages: try the internet first (so updates arrive), fall back to the saved copy if it's slow or down.
   - Images, styles and scripts: use the saved copy, refresh it in the background.
   - Product photos (from Unsplash): saved on the phone the first time they're seen, then shown instantly
     from the saved copy. The shop also saves every product photo ahead of time when the phone is idle.
   - App settings (.webmanifest): always from the internet, so installed apps pick up changes.
   - version.json: always from the internet (used by the "New update available" prompt).
   - Notifications: shows the shop's push messages, and opens the shop when one is tapped. */

const CACHE = "amberquill-v5";
const PHOTOS = "amberquill-photos-v1";   // kept across updates, so photos never need downloading again
const MAX_PHOTOS = 250;
const SHELL = [
    "/",
    "/brand/quill-small.png",
    "/brand/quill.png",
    "/brand/wordmark.png",
    "/brand/quill-small-dark.png",
    "/brand/quill-dark.png",
    "/brand/wordmark-dark.png",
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
            .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

function timeout(ms) {
    return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

// The shop and the owner dashboard (/owner) are two different pages, each with its own saved copy,
// so the dashboard app never opens a saved copy of the shop (or the other way round).
const pageKey = url => (new URL(url).pathname === "/owner" ? "/owner" : "/");

async function pageRequest(request) {
    const cache = await caches.open(CACHE);
    const key = pageKey(request.url);
    const network = fetch(request).then(response => {
        if (response.ok) cache.put(key, response.clone());
        return response;
    });
    try {
        return await Promise.race([network, timeout(PAGE_TIMEOUT)]);
    } catch {
        const saved = await cache.match(key);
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
            // Never save a web page in place of a file (e.g. a "not found" page after a site update).
            const isPage = (response.headers.get("content-type") || "").includes("text/html");
            if (response.ok && response.type !== "opaque" && !isPage) cache.put(request, response.clone());
            return response;
        })
        .catch(() => saved);
    return saved || network;
}

// Photos: saved copy first (instant, works offline), otherwise download and save.
async function photoRequest(request) {
    const cache = await caches.open(PHOTOS);
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved) return saved;
    const response = await fetch(request);
    if (response.ok && response.type === "cors") {
        await cache.put(request, response.clone());
        trimPhotos(cache);
    }
    return response;
}

// Keep the photo store from growing forever: drop the oldest beyond MAX_PHOTOS.
async function trimPhotos(cache) {
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS))) await cache.delete(old);
}

// The page asks us to save product photos ahead of time.
self.addEventListener("message", event => {
    if (event.data?.type !== "warm-images" || !Array.isArray(event.data.urls)) return;
    event.waitUntil((async () => {
        const cache = await caches.open(PHOTOS);
        for (const url of event.data.urls.slice(0, MAX_PHOTOS)) {
            if (!/^https:\/\/images\.unsplash\.com\//.test(url)) continue;
            // Ask for modern formats, like the browser does for a photo on the page.
            const request = new Request(url, { mode: "cors", credentials: "omit", headers: { Accept: "image/avif,image/webp,image/*,*/*;q=0.8" } });
            if (await cache.match(request, { ignoreVary: true })) continue;
            try {
                const response = await fetch(request);
                if (response.ok) await cache.put(request, response);
            } catch { /* offline: try again next visit */ }
        }
    })());
});

self.addEventListener("fetch", event => {
    const { request } = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.hostname === "images.unsplash.com" && request.mode === "cors") {
        event.respondWith(photoRequest(request));
        return;
    }
    if (url.origin !== self.location.origin) return;          // fonts and other sites: leave alone
    if (url.pathname.startsWith("/_vercel/")) return;          // visitor stats
    if (url.pathname === "/version.json") return;              // update check must be live
    if (url.pathname.startsWith("/api/")) return;              // reviews, feedback and the owner dashboard are always live

    if (request.mode === "navigate") {
        event.respondWith(pageRequest(request));
    } else if (/\.(js|css|png|jpe?g|svg|webp|gif|woff2?|json)$/.test(url.pathname)) {
        event.respondWith(fileRequest(request));
    }
});

// A notification from the shop (sent from the owner dashboard), or a new-order alert on the owner's phone.
self.addEventListener("push", event => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text() }; }
    const title = data.title || "AMBERQUILL";
    // An order update (payment confirmed, on delivery…): tell open shop pages to refresh it now.
    if (/^(paid|stage)-/.test(data.tag || "")) {
        self.clients.matchAll({ type: "window", includeUncontrolled: true })
            .then(list => list.forEach(c => c.postMessage({ type: "aq-order-update" }))).catch(() => {});
    }
    event.waitUntil(self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        badge: "/brand/quill-small.png",
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/" }
    }));
});

// Tapping a notification opens the shop (or brings it to the front) at the right page.
self.addEventListener("notificationclick", event => {
    event.notification.close();
    const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
    event.waitUntil((async () => {
        const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        const ours = open.filter(c => new URL(c.url).origin === self.location.origin);
        // Owner alerts go to the dashboard app (/owner); shop messages to the shop.
        const wantOwner = new URL(url).pathname === "/owner";
        const shop = ours.find(c => (new URL(c.url).pathname === "/owner") === wantOwner);
        if (shop) {
            await shop.focus();
            return shop.navigate ? shop.navigate(url).catch(() => {}) : undefined;
        }
        return self.clients.openWindow(url);
    })());
});
