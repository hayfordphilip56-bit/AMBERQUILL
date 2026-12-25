import { timingSafeEqual } from "node:crypto";
import { configured, redis, readAll, clean, send, readBody } from "./_store.js";
import { pushConfigured, countSubscribers, sendToAll } from "./_push.js";

// Owner-only. Needs the ADMIN_KEY passcode (set in Vercel → Settings → Environment Variables)
// sent in the "x-admin-key" header.
//   GET    /api/admin                          → all reviews and feedback
//   DELETE /api/admin?type=review|feedback&id= → remove one
//   POST   /api/admin { title, body, url }      → send a notification to every subscriber
function allowed(req) {
    const expected = process.env.ADMIN_KEY || "";
    const given = String(req.headers["x-admin-key"] || "");
    if (!expected || given.length !== expected.length) return false;
    return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    if (!process.env.ADMIN_KEY) return send(res, 503, { error: "no_admin_key" });
    if (!allowed(req)) {
        await new Promise(r => setTimeout(r, 800)); // slow down guessing
        return send(res, 401, { error: "wrong_key" });
    }

    try {
        if (req.method === "GET") {
            const [reviews, feedback] = await Promise.all([readAll("reviews"), readAll("feedback")]);
            const push = pushConfigured() ? { ready: true, subscribers: await countSubscribers() } : { ready: false, subscribers: 0 };
            return send(res, 200, { reviews, feedback, push });
        }
        if (req.method === "DELETE") {
            const params = new URL(req.url, "http://x").searchParams;
            const type = params.get("type");
            const id = clean(params.get("id"), 40);
            if (!id || !["review", "feedback"].includes(type)) return send(res, 400, { error: "invalid" });
            await redis("HDEL", type === "review" ? "reviews" : "feedback", id);
            return send(res, 200, { ok: true });
        }
        if (req.method === "POST") {
            if (!pushConfigured()) return send(res, 503, { error: "push_not_configured" });
            const body = await readBody(req);
            const title = clean(body.title, 60);
            const text = clean(body.body, 180);
            const url = /^#[\w-]*$/.test(String(body.url || "")) ? body.url : "#home";
            if (!title) return send(res, 400, { error: "invalid" });
            return send(res, 200, await sendToAll({ title, body: text, url }));
        }
        res.setHeader("Allow", "GET, POST, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
