import { configured, redis, readAll, newId, clean, cleanMultiline, tooMany, readBody, send } from "./_store.js";

// GET  /api/reviews?product=ID  → that product's reviews, average and count
// POST /api/reviews             → { productId, productName, name, rating, text }
export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });

    try {
        if (req.method === "GET") {
            const productId = clean(req.query?.product ?? new URL(req.url, "http://x").searchParams.get("product"), 40);
            const all = await readAll("reviews");
            const reviews = all
                .filter(r => r.productId === productId)
                .map(({ id, name, rating, text, at }) => ({ id, name, rating, text, at }));
            const average = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
            return send(res, 200, { reviews, count: reviews.length, average: Math.round(average * 10) / 10 });
        }

        if (req.method === "POST") {
            const body = await readBody(req);
            if (body.website) return send(res, 200, { ok: true }); // hidden trap field: bots fill it in
            const review = {
                id: newId(),
                productId: clean(body.productId, 40),
                productName: clean(body.productName, 80),
                name: clean(body.name, 40),
                rating: Math.round(Number(body.rating)),
                text: cleanMultiline(body.text, 800),
                at: Date.now()
            };
            if (!review.productId || !review.name || review.text.length < 3 || !(review.rating >= 1 && review.rating <= 5)) {
                return send(res, 400, { error: "invalid" });
            }
            if (await tooMany(req, "review")) return send(res, 429, { error: "too_many" });
            await redis("HSET", "reviews", review.id, JSON.stringify(review));
            const { id, name, rating, text, at } = review;
            return send(res, 201, { review: { id, name, rating, text, at } });
        }

        res.setHeader("Allow", "GET, POST");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
