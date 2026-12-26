import { configured, redis, pipeline, readAll, clean, send, isAdmin } from "./_store.js";

// Owner-only. Needs the ADMIN_KEY passcode (set in Vercel → Settings → Environment Variables)
// sent in the "x-admin-key" header.
//   GET    /api/admin                          → all reviews, feedback, customer sign-ups and shop activity
//   DELETE /api/admin?type=review|feedback&id= → remove one
export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    if (!process.env.ADMIN_KEY) return send(res, 503, { error: "no_admin_key" });
    if (!isAdmin(req)) {
        await new Promise(r => setTimeout(r, 800)); // slow down guessing
        return send(res, 401, { error: "wrong_key" });
    }

    try {
        if (req.method === "GET") {
            // The last 60 days, newest first, for the activity charts (30 shown, 30 more to compare with).
            const days = Array.from({ length: 60 }, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
            const [reviews, feedback, users, events, pushCount, pushSent, brandsFlat, modelsFlat, ...perDay] = await Promise.all([
                readAll("reviews"), readAll("feedback"), readAll("users"),
                redis("LRANGE", "activity", 0, -1),
                redis("HLEN", "push"), redis("LRANGE", "push-sent", 0, 19),
                redis("HGETALL", "brands"), redis("HGETALL", "models"),
                pipeline([...days.map(d => ["HGETALL", `daily:${d}`]), ...days.map(d => ["PFCOUNT", `visitors:${d}`])])
            ]).then(([a, b, c, d, e, f, g, h, perDayAll]) => [a, b, c, d, e, f, g, h, ...perDayAll]);
            const counts = perDay.slice(0, days.length);
            const visitors = perDay.slice(days.length);
            const daily = days.map((day, i) => {
                const flat = counts[i] || [];
                const row = { day, visitors: Number(visitors[i]) || 0 };
                for (let j = 0; j < flat.length; j += 2) row[flat[j]] = Number(flat[j + 1]) || 0;
                return row;
            });
            const activity = (events || []).map(e => { try { return JSON.parse(e); } catch { return null; } }).filter(Boolean);
            const pairs = flat => { const out = []; for (let j = 0; j < (flat || []).length; j += 2) out.push([flat[j], Number(flat[j + 1]) || 0]); return out.sort((a, b) => b[1] - a[1]); };
            const devices = {
                brands: pairs(brandsFlat).map(([brand, count]) => ({ brand, count })),
                models: pairs(modelsFlat).slice(0, 30).map(([key, count]) => { const [brand, model] = key.split("|"); return { brand, model, count }; })
            };
            const sent = (pushSent || []).map(e => { try { return JSON.parse(e); } catch { return null; } }).filter(Boolean);
            const push = { ready: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY), subscribers: Number(pushCount) || 0, sent };
            return send(res, 200, { reviews, feedback, users, activity, daily, push, devices, accounts: Boolean(process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID) });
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
