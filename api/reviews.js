import { configured, redis, readAll, newId, clean, cleanMultiline, tooMany, readBody, send } from "./_store.js";
import { signedInUser } from "./_auth.js";

// GET    /api/reviews?product=ID  → that product's reviews, average and count
// GET    /api/reviews?mine=1      → the signed-in customer's own reviews (needs their sign-in token)
// POST   /api/reviews             → { productId, productName, name, rating, text } (linked to the account if signed in)
// DELETE /api/reviews?id=ID       → remove one of your own reviews (needs your sign-in token)
export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });

    try {
        const params = new URL(req.url, "http://x").searchParams;

        if (req.method === "GET" && params.get("mine")) {
            const user = await signedInUser(req);
            if (!user) return send(res, 401, { error: "sign_in" });
            const reviews = (await readAll("reviews"))
                .filter(r => r.uid === user.sub)
                .map(({ id, productId, productName, rating, text, at }) => ({ id, productId, productName, rating, text, at }));
            return send(res, 200, { reviews });
        }

        if (req.method === "DELETE") {
            const user = await signedInUser(req);
            if (!user) return send(res, 401, { error: "sign_in" });
            const id = clean(params.get("id"), 40);
            const saved = JSON.parse((await redis("HGET", "reviews", id)) || "null");
            if (!saved || saved.uid !== user.sub) return send(res, 404, { error: "not_found" });
            await redis("HDEL", "reviews", id);
            return send(res, 200, { ok: true });
        }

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
            // Signed-in customers can find (and delete) their reviews on their account page.
            const user = await signedInUser(req);
            if (user) review.uid = user.sub;
            if (!review.productId || !review.name || review.text.length < 3 || !(review.rating >= 1 && review.rating <= 5)) {
                return send(res, 400, { error: "invalid" });
            }
            if (await tooMany(req, "review")) return send(res, 429, { error: "too_many" });
            await redis("HSET", "reviews", review.id, JSON.stringify(review));
            const { id, name, rating, text, at } = review;
            return send(res, 201, { review: { id, name, rating, text, at } });
        }

        res.setHeader("Allow", "GET, POST, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
