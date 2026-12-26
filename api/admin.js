import { timingSafeEqual } from "node:crypto";
import { configured, redis, readAll, clean, send } from "./_store.js";

// Owner-only. Needs the ADMIN_KEY passcode (set in Vercel → Settings → Environment Variables)
// sent in the "x-admin-key" header.
//   GET    /api/admin                          → all reviews, feedback, customer sign-ups and shop activity
//   DELETE /api/admin?type=review|feedback&id= → remove one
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
            // The last 30 days, newest first, for the activity charts.
            const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
            const [reviews, feedback, users, events, ...perDay] = await Promise.all([
                readAll("reviews"), readAll("feedback"), readAll("users"),
                redis("LRANGE", "activity", 0, -1),
                ...days.map(d => redis("HGETALL", `daily:${d}`)),
                ...days.map(d => redis("PFCOUNT", `visitors:${d}`))
            ]);
            const counts = perDay.slice(0, days.length);
            const visitors = perDay.slice(days.length);
            const daily = days.map((day, i) => {
                const flat = counts[i] || [];
                const row = { day, visitors: Number(visitors[i]) || 0 };
                for (let j = 0; j < flat.length; j += 2) row[flat[j]] = Number(flat[j + 1]) || 0;
                return row;
            });
            const activity = (events || []).map(e => { try { return JSON.parse(e); } catch { return null; } }).filter(Boolean);
            return send(res, 200, { reviews, feedback, users, activity, daily, accounts: Boolean(process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID) });
        }
        if (req.method === "DELETE") {
            const params = new URL(req.url, "http://x").searchParams;
            const type = params.get("type");
            const id = clean(params.get("id"), 40);
            if (!id || !["review", "feedback"].includes(type)) return send(res, 400, { error: "invalid" });
            await redis("HDEL", type === "review" ? "reviews" : "feedback", id);
            return send(res, 200, { ok: true });
        }
        res.setHeader("Allow", "GET, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
