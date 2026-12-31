import { readFileSync } from "node:fs";
import { configured, redis, clean, cleanMultiline, tooMany, readBody, send } from "./_store.js";
import { sendToAll, idOf } from "./_push.js";

// New orders, so the owner sees them in the dashboard and gets a notification on their phone.
//   POST /api/order { action: "place", code, method, items: [{ id, size, qty }], name, phone, email, area, notes, spot?, lang }
//   POST /api/order { action: "sent", code }   → the customer opened WhatsApp with the order
//   POST /api/order { action: "paid", code }   → the customer says they've sent the payment (owner is alerted)
//   GET  /api/order?codes=AQ-XXXXX,AQ-YYYYY    → whether each order's payment is confirmed (for "My orders")
// The owner confirms payment in the dashboard (PUT /api/admin?type=order); if the customer has the
// shop's notifications on, their phone (saved as pushId with the order) is told straight away.
// Prices always come from products.json here, never from the phone. Orders live in the Redis hash
// "orders" (keyed by order code); the dashboard removes them after 6 months.

const PRODUCTS = JSON.parse(readFileSync(new URL("../products.json", import.meta.url), "utf8"));
const METHODS = { "send-mtn": "MTN MoMo", "send-telecel": "Telecel Cash" };
// Limits per hour. A whole campus can share one internet connection, so the tight limit is per phone number.
const ORDERS_PER_PHONE = 10;
const ORDERS_PER_CONNECTION = 200;
const PAID_PER_CONNECTION = 200;
const CHECKS_PER_CONNECTION = 6000;
const CODE = /^AQ-[A-Z0-9]{5}$/;
const money = n => `GH₵${n.toFixed(2)}`;

// The exact delivery spot, if the customer chose to share it: { lat, lng, acc } (acc in metres).
function cleanSpot(spot) {
    const { lat, lng, acc } = spot && typeof spot === "object" ? spot : {};
    if (![lat, lng, acc].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || acc < 0) return null;
    return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), acc: Math.min(Math.round(acc), 99999) };
}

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
    if (req.method !== "POST" && req.method !== "GET") { res.setHeader("Allow", "GET, POST"); return send(res, 405, { error: "method" }); }
    if (!configured()) return send(res, 503, { error: "not_configured" });
    try {
        if (req.method === "GET") {
            const codes = [...new Set(String(new URL(req.url, "http://x").searchParams.get("codes") || "").split(","))].filter(c => CODE.test(c)).slice(0, 20);
            if (!codes.length) return send(res, 400, { error: "invalid" });
            if (await tooMany(req, "order-status", CHECKS_PER_CONNECTION)) return send(res, 429, { error: "too_many" });
            const saved = await redis("HMGET", "orders", ...codes);
            const statuses = {};
            codes.forEach((code, i) => {
                if (!saved?.[i]) return;
                let o; try { o = JSON.parse(saved[i]); } catch { return; }
                // Only the status: nothing personal comes back from here.
                const stage = ["received", "processing", "delivery", "delivered"].includes(o.stage) ? o.stage : o.done ? "delivered" : "received";
                statuses[code] = { paid: Boolean(o.paid), paidAt: o.paid ? o.paidAt || null : null, done: Boolean(o.done), stage, stageAt: o.stageAt || {}, customerPaid: Boolean(o.customerPaidAt) };
            });
            res.setHeader("Cache-Control", "no-store");
            return send(res, 200, { statuses });
        }

        const data = await readBody(req);
        const code = String(data.code || "");
        if (!CODE.test(code)) return send(res, 400, { error: "invalid" });

        if (data.action === "paid") {
            const saved = await redis("HGET", "orders", code);
            if (!saved) return send(res, 404, { error: "not_found" });
            const order = JSON.parse(saved);
            if (!order.paid && !order.customerPaidAt) {
                if (await tooMany(req, "order-paid", PAID_PER_CONNECTION)) return send(res, 429, { error: "too_many" });
                order.customerPaidAt = Date.now();
                await redis("HSET", "orders", code, JSON.stringify(order));
                const via = METHODS[order.method] || "Mobile Money";
                await sendToAll("push-owner", {
                    title: `Payment sent? ${code} · ${money(Number(order.total || 0))}`,
                    body: `${order.name} says they sent ${money(Number(order.total || 0))} by ${via}. Check your ${via} messages, then tap Confirm payment in the dashboard.`,
                    url: "/owner",
                    tag: `order-${code}`
                }, { urgency: "high" }).catch(err => console.error(err));
            }
            return send(res, 200, { ok: true });
        }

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
        // Phones send an order again until they hear it arrived: one we already have is simply confirmed.
        if (await redis("HEXISTS", "orders", code)) return send(res, 200, { ok: true });
        const cart = priceCart(data.items);
        const name = clean(data.name, 80);
        const phone = clean(data.phone, 20);
        const area = clean(data.area, 80);
        const email = clean(data.email, 120).toLowerCase();
        if (!cart || !name || phone.replace(/\D/g, "").length < 9 || area.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !METHODS[data.method]) return send(res, 400, { error: "invalid" });
        if (await tooMany(req, "order-phone", ORDERS_PER_PHONE, phone.replace(/\D/g, "").slice(-9)) || await tooMany(req, "order", ORDERS_PER_CONNECTION)) return send(res, 429, { error: "too_many" });

        const order = {
            code, at: Date.now(), total: cart.total, items: cart.lines,
            name, phone, email, area, notes: cleanMultiline(data.notes, 300),
            method: data.method, lang: data.lang === "fr" ? "fr" : "en", sent: false, done: false, paid: false, stage: "received", stageAt: {}
        };
        const spot = cleanSpot(data.spot);
        if (spot) order.spot = spot;
        // The customer's phone, if they switched the shop's notifications on, to tell them when payment is confirmed.
        if (typeof data.push === "string" && data.push.length < 1000) {
            const pushId = idOf(data.push);
            if (await redis("HEXISTS", "push", pushId)) order.pushId = pushId;
        }
        // The same order sent twice (a retry) is only saved and announced once.
        const isNew = await redis("HSETNX", "orders", code, JSON.stringify(order));
        if (!isNew) return send(res, 200, { ok: true });

        const count = cart.lines.reduce((s, l) => s + l.qty, 0);
        const first = cart.lines[0];
        const what = `${first.qty} × ${first.name}${first.size ? ` (${first.size})` : ""}${cart.lines.length > 1 ? ` + ${cart.lines.length - 1} more` : ""}`;
        await sendToAll("push-owner", {
            title: `New order ${code} · ${money(cart.total)}`,
            body: `${what}\n${name}${order.area ? `, ${order.area}` : ""} · ${count} item${count === 1 ? "" : "s"} · pays by ${METHODS[data.method]}`,
            url: "/owner",
            tag: `order-${code}`
        }, { urgency: "high" }).catch(err => console.error(err));
        return send(res, 201, { ok: true });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
