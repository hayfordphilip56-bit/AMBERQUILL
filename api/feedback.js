import { configured, redis, readAll, newId, clean, cleanMultiline, tooMany, readBody, send } from "./_store.js";

// GET  /api/feedback → the app's public star rating { average, count } (messages stay private)
// POST /api/feedback → { rating, message, name, contact }. Only the owner can read messages (see /api/admin).
export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    if (req.method === "GET") {
        try {
            const ratings = (await readAll("feedback")).map(f => f.rating).filter(Boolean);
            const average = ratings.length ? ratings.reduce((s, r) => s + r, 0) / ratings.length : 0;
            res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300"); // shared cache: at most 5 minutes old
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            return res.end(JSON.stringify({ average: Math.round(average * 10) / 10, count: ratings.length }));
        } catch (err) {
            console.error(err);
            return send(res, 500, { error: "server" });
        }
    }
    if (req.method !== "POST") {
        res.setHeader("Allow", "GET, POST");
        return send(res, 405, { error: "method" });
    }

    try {
        const body = await readBody(req);
        if (body.website) return send(res, 200, { ok: true }); // hidden trap field: bots fill it in
        const rating = Math.round(Number(body.rating));
        const item = {
            id: newId(),
            rating: rating >= 1 && rating <= 5 ? rating : null,
            message: cleanMultiline(body.message, 1500),
            name: clean(body.name, 60),
            contact: clean(body.contact, 80),
            page: clean(body.page, 60),
            at: Date.now()
        };
        if (item.message.length < 3 && !item.rating) return send(res, 400, { error: "invalid" });
        if (await tooMany(req, "feedback")) return send(res, 429, { error: "too_many" });
        await redis("HSET", "feedback", item.id, JSON.stringify(item));
        return send(res, 201, { ok: true });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
