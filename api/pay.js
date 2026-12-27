import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { configured, redis, clean, tooMany, readBody, send } from "./_store.js";

// Mobile money payments through Paystack (MTN MoMo and Telecel Cash only).
//   GET  /api/pay                       → { ready } — is Paystack switched on?
//   POST /api/pay  { action: "charge", code, provider: "mtn"|"telecel", phone, email, items: [{ id, size, qty }] }
//        → asks Paystack to send a payment prompt to the customer's phone
//   POST /api/pay  { action: "otp", reference, otp }   → when the network sends the customer a code to type in
//   GET  /api/pay?reference=…           → has it been paid?
// Needs PAYSTACK_SECRET_KEY in Vercel → Settings → Environment Variables (from the Paystack dashboard →
// Settings → API Keys). The amount is always worked out here from products.json, never taken from the phone.

const SECRET = process.env.PAYSTACK_SECRET_KEY || "";
const PROVIDERS = { mtn: "mtn", telecel: "vod" }; // Paystack still calls Telecel by its old name, Vodafone
const PRODUCTS = JSON.parse(readFileSync(new URL("../products.json", import.meta.url), "utf8"));

async function paystack(path, body) {
    const res = await fetch(`https://api.paystack.co${path}`, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.status !== false, data: data.data || {}, message: data.message || "" };
}

// What the customer is told, from Paystack's answer.
function outcome({ ok, data, message }) {
    if (!ok) return { status: "failed", message: data.message || message || "The payment couldn't be started." };
    return { status: data.status || "pending", message: data.display_text || data.message || "", reference: data.reference };
}

// Price the cart from our own product list.
function priceCart(items) {
    if (!Array.isArray(items) || !items.length || items.length > 30) return null;
    let total = 0;
    const lines = [];
    for (const item of items) {
        const product = PRODUCTS.find(p => String(p.id) === String(item.id));
        const qty = Math.floor(Number(item.qty));
        if (!product || product.soldOut || !(Number(product.price) > 0) || !(qty >= 1 && qty <= 20)) return null;
        total += Number(product.price) * qty;
        lines.push(`${qty} x ${product.name}${item.size ? ` (${clean(item.size, 8)})` : ""}`);
    }
    return { pesewas: Math.round(total * 100), lines };
}

// Ghana numbers as Paystack wants them: 0XXXXXXXXX.
function localPhone(value) {
    let digits = String(value || "").replace(/\D/g, "");
    if (digits.startsWith("233")) digits = "0" + digits.slice(3);
    if (digits.length === 9) digits = "0" + digits;
    return /^0\d{9}$/.test(digits) ? digits : "";
}

export default async function handler(req, res) {
    const params = new URL(req.url, "http://x").searchParams;
    try {
        if (req.method === "GET" && !params.get("reference")) return send(res, 200, { ready: Boolean(SECRET) });
        if (!SECRET) return send(res, 503, { error: "not_configured" });

        if (req.method === "GET") {
            const reference = clean(params.get("reference"), 60);
            if (!/^[A-Za-z0-9-]+$/.test(reference)) return send(res, 400, { error: "invalid" });
            const result = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
            const d = result.data;
            let expected = null;
            if (configured()) expected = Number(await redis("GET", `pay:${reference}`)) || null;
            const paid = result.ok && d.status === "success" && d.currency === "GHS" && (!expected || Number(d.amount) >= expected);
            return send(res, 200, {
                paid,
                status: paid ? "success" : d.status === "success" ? "mismatch" : (d.status || "pending"),
                amount: Number(d.amount || 0) / 100,
                message: d.gateway_response || ""
            });
        }

        if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return send(res, 405, { error: "method" }); }
        const body = await readBody(req);

        if (body.action === "otp") {
            const reference = clean(body.reference, 60), otp = clean(body.otp, 12).replace(/\s/g, "");
            if (!/^[A-Za-z0-9-]+$/.test(reference) || !/^\d{3,10}$/.test(otp)) return send(res, 400, { error: "invalid" });
            return send(res, 200, outcome(await paystack("/charge/submit_otp", { otp, reference })));
        }

        if (body.action === "charge") {
            if (configured() && await tooMany(req, "pay", 12)) return send(res, 429, { error: "too_many" });
            const provider = PROVIDERS[body.provider];
            const phone = localPhone(body.phone);
            const email = clean(body.email, 120);
            const code = clean(body.code, 20).replace(/[^A-Z0-9-]/gi, "");
            const cart = priceCart(body.items);
            if (!provider || !phone || !/^\S+@\S+\.\S+$/.test(email) || !code || !cart) return send(res, 400, { error: "invalid" });

            const reference = `${code}-${randomBytes(4).toString("hex")}`;
            if (configured()) await redis("SET", `pay:${reference}`, String(cart.pesewas), "EX", 86400 * 3);
            const result = await paystack("/charge", {
                email,
                amount: String(cart.pesewas),
                currency: "GHS",
                reference,
                mobile_money: { phone, provider },
                metadata: { order: code, items: cart.lines.join(", "), custom_fields: [{ display_name: "Order", variable_name: "order", value: code }] }
            });
            return send(res, 200, { ...outcome(result), reference, amount: cart.pesewas / 100 });
        }

        return send(res, 400, { error: "invalid" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
