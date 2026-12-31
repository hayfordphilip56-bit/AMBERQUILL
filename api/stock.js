import { configured, send } from "./_store.js";
import { readStock } from "./_stock.js";

// GET /api/stock → { stock: { "1": { left: null, sizes: { M: 5, L: 0 }, out: false } } }: units left and out-of-stock products, for the shop.
// Only products the owner has counted or marked are listed. The owner changes them with PUT /api/admin?type=stock.
export default async function handler(req, res) {
    if (req.method !== "GET") { res.setHeader("Allow", "GET"); return send(res, 405, { error: "method" }); }
    if (!configured()) return send(res, 503, { error: "not_configured" });
    try {
        const stock = Object.fromEntries(Object.entries(await readStock()).map(([id, s]) => [id, { left: s.left, sizes: s.sizes, out: s.off || s.left === 0 }]));
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "public, max-age=0, s-maxage=15"); // shared cache: at most 15 seconds old
        return res.end(JSON.stringify({ stock }));
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
