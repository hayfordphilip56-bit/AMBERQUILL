import { readFileSync } from "node:fs";
import { configured, redis, clean, cleanMultiline, tooMany, readBody, send } from "./_store.js";
import { sendToAll } from "./_push.js";

// New orders, so the owner sees them in the dashboard and gets a notification on their phone.
//   POST /api/order { action: "place", code, method, items: [{ id, size, qty }], name, phone, area, notes }
//   POST /api/order { action: "sent", code }   → the customer opened WhatsApp with the order
// Prices always come from products.json here, never from the phone. Orders live in the Redis hash
// "orders" (keyed by order code); the dashboard removes them after 6 months.

const PRODUCTS = JSON.parse(readFileSync(new URL("../products.json", import.meta.url), "utf8"));
const METHODS = { "send-mtn": "MTN MoMo", "send-telecel": "Telecel Cash" };
const CODE = /^AQ-[A-Z0-9]{5}$/;
const money = n => `GH₵${n.toFixed(2)}`;

function priceCart(items) {
    if (!Array.isArray(items) || !items.length || items.length > 30) return null;
    let total = 0;
    const lines = [];
    for (const item of items) {
        const product = PRODUCTS.find(p => String(p.id) === String(item.id));
        const qty = Math.floor(Number(item.qty));
        if (!product || product.soldOut || !(Number(product.price) > 0) || !(qty >= 1 && qty <= 20)) return null;
        total += Number(product.price) * qty;
        lines.push({ id: product.id, name: product.name, size: clean(item.size, 10), qty, price: Number(product.price) });
    }
    return { total, lines };
}

export default async function handler(req, res) {
    if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "method" }); }
    if (!configured()) return send(res, 503, { error: "not_configured" });
    try {
        const data = await readBody(req);
        const code = String(data.code || "");
        if (!CODE.test(code)) return send(res, 400, { error: "invalid" });

        if (data.action === "sent") {
            const saved = await redis("HGET", "orders", code);
            if (!saved) return send(res, 404, { error: "not_found" });
            const order = JSON.parse(saved);
            if (!order.sent) {
                order.sent = true;
                order.sentAt = Date.now();
                await redis("HSET", "orders", code, JSON.stringify(order));
            }
            return send(res, 200, { ok: true });
        }

        if (data.action !== "place") return send(res, 400, { error: "invalid" });
        const cart = priceCart(data.items);
        const name = clean(data.name, 80);
        const phone = clean(data.phone, 20);
        if (!cart || !name || phone.replace(/\D/g, "").length < 9 || !METHODS[data.method]) return send(res, 400, { error: "invalid" });
        if (await tooMany(req, "order", 10)) return send(res, 429, { error: "too_many" });

        const order = {
            code, at: Date.now(), total: cart.total, items: cart.lines,
            name, phone, area: clean(data.area, 80), notes: cleanMultiline(data.notes, 300),
            method: data.method, sent: false, done: false
        };
        // The same order sent twice (a retry) is only saved and announced once.
        const isNew = await redis("HSETNX", "orders", code, JSON.stringify(order));
        if (!isNew) return send(res, 200, { ok: true });

        const count = cart.lines.reduce((s, l) => s + l.qty, 0);
        const first = cart.lines[0];
        const what = `${first.qty} × ${first.name}${first.size ? ` (${first.size})` : ""}${cart.lines.length > 1 ? ` + ${cart.lines.length - 1} more` : ""}`;
        await sendToAll("push-owner", {
            title: `New order ${code} · ${money(cart.total)}`,
            body: `${what}\n${name}${order.area ? `, ${order.area}` : ""} · ${count} item${count === 1 ? "" : "s"} · pays by ${METHODS[data.method]}`,
            url: "/#admin",
            tag: `order-${code}`
        }, { urgency: "high" }).catch(err => console.error(err));
        return send(res, 201, { ok: true });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
