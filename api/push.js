import { configured, redis, clean, tooMany, readBody, send, isAdmin } from "./_store.js";
import { PUBLIC, pushReady, idOf, validSubscription, cleanSubscription, sendToAll } from "./_push.js";

// Push notifications.
//   GET    /api/push                 → { publicKey } so a phone can switch notifications on
//   POST   /api/push                 → save a phone's subscription   { subscription, lang }
//   DELETE /api/push                 → forget it                     { endpoint }
//   POST   /api/push?send=1 (owner)  → send a notification to everyone { title, body, url }
//   POST   /api/push?owner=1 (owner) → get new-order alerts on this phone { subscription }
//   POST   /api/push?owner=1&test=1 (owner) → send a test alert to the owner's phones
//   DELETE /api/push?owner=1 (owner) → stop new-order alerts on this phone { endpoint }
// Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Vercel → Settings → Environment Variables
// (make them once with: npx web-push generate-vapid-keys). Subscriptions live in the Redis hashes
// "push" (customers) and "push-owner" (the owner's phones).

// Only links inside the shop.
function safeUrl(url) {
    const u = clean(url, 200);
    return /^\/(#[a-z0-9-]*)?$/i.test(u) ? u : "/";
}

export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    const params = new URL(req.url, "http://x").searchParams;

    try {
        if (req.method === "GET") return send(res, 200, { publicKey: PUBLIC || null });

        if (params.get("owner")) {
            if (!isAdmin(req)) {
                await new Promise(r => setTimeout(r, 800));
                return send(res, 401, { error: "wrong_key" });
            }
            if (!pushReady()) return send(res, 503, { error: "no_vapid_keys" });
            const data = await readBody(req);
            if (req.method === "POST" && params.get("test")) {
                const result = await sendToAll("push-owner", { title: "Order alerts are on", body: "You'll get a notification like this for every new AMBERQUILL order.", url: "/#admin", tag: "owner-test" }, { urgency: "high" });
                return send(res, 200, result);
            }
            if (req.method === "POST") {
                if (!validSubscription(data.subscription)) return send(res, 400, { error: "invalid" });
                await redis("HSET", "push-owner", idOf(data.subscription.endpoint), JSON.stringify({ subscription: cleanSubscription(data.subscription), at: Date.now() }));
                return send(res, 201, { ok: true });
            }
            if (req.method === "DELETE") {
                if (typeof data.endpoint !== "string" || !data.endpoint) return send(res, 400, { error: "invalid" });
                await redis("HDEL", "push-owner", idOf(data.endpoint));
                return send(res, 200, { ok: true });
            }
            return send(res, 405, { error: "method" });
        }

        if (req.method === "POST" && params.get("send")) {
            if (!isAdmin(req)) {
                await new Promise(r => setTimeout(r, 800));
                return send(res, 401, { error: "wrong_key" });
            }
            if (!pushReady()) return send(res, 503, { error: "no_vapid_keys" });
            const data = await readBody(req);
            const message = { title: clean(data.title, 60), body: clean(data.body, 180), url: safeUrl(data.url) };
            if (!message.title || !message.body) return send(res, 400, { error: "invalid" });
            const result = await sendToAll("push", message);
            await redis("LPUSH", "push-sent", JSON.stringify({ ...message, ...result, at: Date.now() }));
            await redis("LTRIM", "push-sent", 0, 49);
            return send(res, 200, result);
        }

        if (req.method === "POST") {
            if (!PUBLIC) return send(res, 503, { error: "no_vapid_keys" });
            const data = await readBody(req);
            if (!validSubscription(data.subscription)) return send(res, 400, { error: "invalid" });
            if (await tooMany(req, "push", 10)) return send(res, 429, { error: "too_many" });
            const lang = data.lang === "fr" ? "fr" : "en";
            await redis("HSET", "push", idOf(data.subscription.endpoint), JSON.stringify({ subscription: cleanSubscription(data.subscription), lang, at: Date.now() }));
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
