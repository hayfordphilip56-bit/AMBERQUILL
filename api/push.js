import { configured, redis, readBody, send, tooMany } from "./_store.js";
import { publicKey, pushConfigured, subId } from "./_push.js";

// Customers switching notifications on or off (Settings → Notifications).
//   GET    /api/push  → { publicKey }  (the phone needs it to sign up)
//   POST   /api/push  { subscription } → save
//   DELETE /api/push  { endpoint }     → remove
export default async function handler(req, res) {
    if (!configured() || !pushConfigured()) return send(res, 503, { error: "not_configured" });
    try {
        if (req.method === "GET") return send(res, 200, { publicKey: publicKey() });

        const body = await readBody(req);
        if (req.method === "POST") {
            const sub = body.subscription;
            const ok = sub && typeof sub.endpoint === "string" && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000
                && sub.keys && typeof sub.keys.p256dh === "string" && typeof sub.keys.auth === "string";
            if (!ok) return send(res, 400, { error: "invalid" });
            if (await tooMany(req, "push", 10)) return send(res, 429, { error: "slow_down" });
            const clean = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh.slice(0, 200), auth: sub.keys.auth.slice(0, 100) } };
            await redis("HSET", "push", subId(sub.endpoint), JSON.stringify({ subscription: clean, at: Date.now() }));
            return send(res, 201, { ok: true });
        }
        if (req.method === "DELETE") {
            if (typeof body.endpoint !== "string") return send(res, 400, { error: "invalid" });
            await redis("HDEL", "push", subId(body.endpoint));
            return send(res, 200, { ok: true });
        }
        res.setHeader("Allow", "GET, POST, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
