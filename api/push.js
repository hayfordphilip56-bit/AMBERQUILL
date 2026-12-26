import { createHash } from "node:crypto";
import webpush from "web-push";
import { configured, redis, clean, tooMany, readBody, send, isAdmin } from "./_store.js";

// Push notifications.
//   GET    /api/push                 → { publicKey } so a phone can switch notifications on
//   POST   /api/push                 → save a phone's subscription   { subscription, lang }
//   DELETE /api/push                 → forget it                     { endpoint }
//   POST   /api/push?send=1 (owner)  → send a notification to everyone { title, body, url }
// Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Vercel → Settings → Environment Variables
// (make them once with: npx web-push generate-vapid-keys). Subscriptions live in the Redis hash "push".

const PUBLIC = process.env.VAPID_PUBLIC_KEY || "";
const PRIVATE = process.env.VAPID_PRIVATE_KEY || "";
const SITE = "https://amberquill.vercel.app";
// Only the real browser push services, so nobody can make us send requests anywhere else.
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//i;

const idOf = endpoint => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

function validSubscription(s) {
    return s && typeof s.endpoint === "string" && s.endpoint.length < 1000 && PUSH_HOSTS.test(s.endpoint) &&
        s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string" &&
        s.keys.p256dh.length < 200 && s.keys.auth.length < 100;
}

// Only links inside the shop.
function safeUrl(url) {
    const u = clean(url, 200);
    return /^\/(#[a-z0-9-]*)?$/i.test(u) ? u : "/";
}

async function sendToAll({ title, body, url }) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || SITE, PUBLIC, PRIVATE);
    const payload = JSON.stringify({ title, body, url });
    const all = (await redis("HGETALL", "push")) || [];
    let sent = 0, failed = 0, removed = 0;
    const jobs = [];
    for (let i = 0; i < all.length; i += 2) {
        const id = all[i];
        let entry; try { entry = JSON.parse(all[i + 1]); } catch { continue; }
        jobs.push(webpush.sendNotification(entry.subscription, payload, { TTL: 60 * 60 * 24 * 3, urgency: "normal" })
            .then(() => { sent++; })
            .catch(async err => {
                // 404 / 410: the phone switched notifications off or the app was removed.
                if (err.statusCode === 404 || err.statusCode === 410) { removed++; await redis("HDEL", "push", id); }
                else failed++;
            }));
        if (jobs.length >= 50) await Promise.all(jobs.splice(0));
    }
    await Promise.all(jobs);
    return { sent, failed, removed };
}

export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    const params = new URL(req.url, "http://x").searchParams;

    try {
        if (req.method === "GET") return send(res, 200, { publicKey: PUBLIC || null });

        if (req.method === "POST" && params.get("send")) {
            if (!isAdmin(req)) {
                await new Promise(r => setTimeout(r, 800));
                return send(res, 401, { error: "wrong_key" });
            }
            if (!PUBLIC || !PRIVATE) return send(res, 503, { error: "no_vapid_keys" });
            const data = await readBody(req);
            const message = { title: clean(data.title, 60), body: clean(data.body, 180), url: safeUrl(data.url) };
            if (!message.title || !message.body) return send(res, 400, { error: "invalid" });
            const result = await sendToAll(message);
            await redis("LPUSH", "push-sent", JSON.stringify({ ...message, ...result, at: Date.now() }));
            await redis("LTRIM", "push-sent", 0, 49);
            return send(res, 200, result);
        }

        if (req.method === "POST") {
            if (!PUBLIC) return send(res, 503, { error: "no_vapid_keys" });
            const data = await readBody(req);
            if (!validSubscription(data.subscription)) return send(res, 400, { error: "invalid" });
            if (await tooMany(req, "push", 10)) return send(res, 429, { error: "too_many" });
            const { endpoint, keys } = data.subscription;
            const lang = data.lang === "fr" ? "fr" : "en";
            await redis("HSET", "push", idOf(endpoint), JSON.stringify({ subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, lang, at: Date.now() }));
            return send(res, 201, { ok: true });
        }

        if (req.method === "DELETE") {
            const data = await readBody(req);
            const endpoint = typeof data.endpoint === "string" ? data.endpoint : "";
            if (!endpoint) return send(res, 400, { error: "invalid" });
            await redis("HDEL", "push", idOf(endpoint));
            return send(res, 200, { ok: true });
        }

        res.setHeader("Allow", "GET, POST, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
