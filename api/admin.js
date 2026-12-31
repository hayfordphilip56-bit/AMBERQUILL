import { configured, redis, pipeline, readAll, clean, readBody, send, isAdmin } from "./_store.js";
import { sendToOne, langOf } from "./_push.js";
import { readStock, takeStock, returnStock } from "./_stock.js";

const STAGES = ["received", "processing", "delivery", "delivered"];
const stageOf = o => (STAGES.includes(o.stage) ? o.stage : o.done ? "delivered" : "received");

// Money made: a running total per month in the "sales" hash ("2026-12:p" = pesewas, "2026-12:n" = paid orders).
// It is kept for good, so monthly and yearly totals survive orders being removed after 6 months.
// An order counts once, in the month its payment was confirmed (order.counted remembers which month).
const monthOf = at => new Date(at).toISOString().slice(0, 7);
const pesewas = o => Math.round(Number(o.total || 0) * 100);
async function countSale(order, sign) {
    const month = sign > 0 ? monthOf(order.paidAt || order.at || Date.now()) : order.counted;
    if (!month) return;
    await pipeline([["HINCRBY", "sales", `${month}:p`, sign * pesewas(order)], ["HINCRBY", "sales", `${month}:n`, sign]]);
    if (sign > 0) order.counted = month; else delete order.counted;
}
// Units sold per product, kept for good in the "sold" hash ("1:u" = units, "1:p" = pesewas), for the
// dashboard's best sellers. Counted when payment is confirmed (order.itemsCounted), like the money.
async function countItems(order, sign) {
    const lines = (order.items || []).filter(i => i && i.id != null && Number(i.qty) > 0);
    if (lines.length) await pipeline(lines.flatMap(i => [
        ["HINCRBY", "sold", `${i.id}:u`, sign * Math.floor(Number(i.qty))],
        ["HINCRBY", "sold", `${i.id}:p`, sign * Math.round(Number(i.price || 0) * Number(i.qty) * 100)]
    ]));
    if (sign > 0) order.itemsCounted = true; else delete order.itemsCounted;
}
// What the customer's phone is told when their order moves on (if they switched notifications on).
const STAGE_MESSAGES = {
    processing: (o, fr) => fr
        ? { title: `Commande en préparation · ${o.code}`, body: "Nous préparons vos articles." }
        : { title: `Your order is being prepared · ${o.code}`, body: "We're getting your pieces ready." },
    delivery: (o, fr) => fr
        ? { title: `Commande en route · ${o.code}`, body: `Votre commande est en cours de livraison${o.area ? ` vers ${o.area}` : ""}.` }
        : { title: `Your order is on its way · ${o.code}`, body: `Your order is out for delivery${o.area ? ` to ${o.area}` : ""}.` },
    delivered: (o, fr) => fr
        ? { title: `Commande livrée · ${o.code}`, body: "Votre commande a été livrée. Merci d'avoir choisi AMBERQUILL !" }
        : { title: `Delivered · ${o.code}`, body: "Your order has been delivered. Thank you for shopping with AMBERQUILL!" }
};

// Owner-only. Needs the ADMIN_KEY passcode (set in Vercel → Settings → Environment Variables)
// sent in the "x-admin-key" header.
//   GET    /api/admin                          → orders, reviews, feedback, customer sign-ups and shop activity
//   DELETE /api/admin?type=review|feedback|order&id= → remove one
//   PUT    /api/admin?type=order&id=           → move an order along, or confirm its payment   { stage } / { paid }
//   PUT    /api/admin?type=stock&id=           → units left of a product { left } (null = stop counting) / marked out of stock { off }
//          stage: received → processing → delivery (on its way) → delivered. "delivered" is the old { done }.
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
            const [orders, ownerPhones, reviews, feedback, users, events, pushCount, pushSent, brandsFlat, modelsFlat, ...perDay] = await Promise.all([
                readAll("orders"), redis("HLEN", "push-owner"), readAll("reviews"), readAll("feedback"), readAll("users"),
                redis("LRANGE", "activity", 0, -1),
                redis("HLEN", "push"), redis("LRANGE", "push-sent", 0, 19),
                redis("HGETALL", "brands"), redis("HGETALL", "models"),
                pipeline([...days.map(d => ["HGETALL", `daily:${d}`]), ...days.map(d => ["PFCOUNT", `visitors:${d}`])])
            ]).then(all => [...all.slice(0, -1), ...all[all.length - 1]]);
            // Paid orders not yet in the money totals (those confirmed before the totals existed).
            for (const o of orders.filter(o => o.paid && (!o.counted || !o.itemsCounted) && o.code)) {
                if (!o.counted) await countSale(o, 1);
                if (!o.itemsCounted) await countItems(o, 1);
                await redis("HSET", "orders", o.code, JSON.stringify(o));
            }
            const stock = await readStock();
            const soldFlat = await redis("HGETALL", "sold");
            const sold = {};
            for (let j = 0; j < (soldFlat || []).length; j += 2) {
                const [pid, kind] = String(soldFlat[j]).split(":");
                sold[pid] = sold[pid] || { units: 0, amount: 0 };
                if (kind === "u") sold[pid].units = Number(soldFlat[j + 1]) || 0;
                if (kind === "p") sold[pid].amount = (Number(soldFlat[j + 1]) || 0) / 100;
            }
            const salesFlat = await redis("HGETALL", "sales");
            const sales = {};
            for (let j = 0; j < (salesFlat || []).length; j += 2) {
                const [month, kind] = String(salesFlat[j]).split(":");
                sales[month] = sales[month] || { amount: 0, count: 0 };
                if (kind === "p") sales[month].amount = (Number(salesFlat[j + 1]) || 0) / 100;
                if (kind === "n") sales[month].count = Number(salesFlat[j + 1]) || 0;
            }
            // Orders are kept for 6 months.
            const keepFrom = Date.now() - 183 * 864e5;
            const old = orders.filter(o => o.at < keepFrom);
            if (old.length) await redis("HDEL", "orders", ...old.map(o => o.code));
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
            const push = { ready: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY), subscribers: Number(pushCount) || 0, ownerPhones: Number(ownerPhones) || 0, sent };
            return send(res, 200, { orders: orders.filter(o => o.at >= keepFrom), sales, sold, stock, reviews, feedback, users, activity, daily, push, devices, accounts: Boolean(process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID) });
        }
        const params = new URL(req.url, "http://x").searchParams;
        const type = params.get("type");
        const id = clean(params.get("id"), 40);
        if (req.method === "DELETE") {
            const hash = { review: "reviews", feedback: "feedback", order: "orders" }[type];
            if (!id || !hash) return send(res, 400, { error: "invalid" });
            // A deleted order no longer counts towards the money made.
            if (hash === "orders") {
                const saved = await redis("HGET", "orders", id);
                const order = saved ? JSON.parse(saved) : null;
                if (order?.counted) await countSale(order, -1);
                if (order?.itemsCounted) await countItems(order, -1);
                // Its pieces go back in stock, unless the customer already has them.
                if (order && stageOf(order) !== "delivered") await returnStock(order);
            }
            await redis("HDEL", hash, id);
            return send(res, 200, { ok: true, ...(hash === "orders" ? { stock: await readStock() } : {}) });
        }
        if (req.method === "PUT" && type === "stock" && id) {
            const data = await readBody(req);
            const commands = [];
            if ("left" in data) {
                if (data.left !== null && !(Number.isInteger(data.left) && data.left >= 0 && data.left <= 9999)) return send(res, 400, { error: "invalid" });
                commands.push(data.left === null ? ["HDEL", "stock", id] : ["HSET", "stock", id, data.left]);
            }
            if ("off" in data) commands.push(data.off ? ["HSET", "stock-off", id, "1"] : ["HDEL", "stock-off", id]);
            if (!commands.length) return send(res, 400, { error: "invalid" });
            for (const command of commands) await redis(...command);
            return send(res, 200, { ok: true, stock: await readStock() });
        }
        if (req.method === "PUT" && type === "order" && id) {
            const saved = await redis("HGET", "orders", id);
            if (!saved) return send(res, 404, { error: "not_found" });
            const data = await readBody(req);
            const order = JSON.parse(saved);
            // The owner emailed a ticket to the customer (from their own email app): one per phase,
            // and only for a phase the order has reached.
            if (data.ticketSent) {
                const phase = STAGES.includes(data.ticketSent) ? data.ticketSent : "received";
                if (STAGES.indexOf(phase) > STAGES.indexOf(stageOf(order))) return send(res, 400, { error: "not_reached" });
                order.ticketsSent = { ...(order.ticketSentAt && !order.ticketsSent ? { received: order.ticketSentAt } : {}), ...(order.ticketsSent || {}), [phase]: Date.now() };
            }
            // Where the order is: received → processing → on delivery → delivered (each with the time it was confirmed).
            const before = stageOf(order);
            let stage = STAGES.includes(data.stage) ? data.stage : "done" in data ? (data.done ? "delivered" : "received") : null;
            if ("stage" in data && !stage) return send(res, 400, { error: "invalid" });
            if (stage) {
                const n = STAGES.indexOf(stage);
                const times = { ...(order.stageAt || {}) };
                STAGES.forEach((s, i) => {
                    if (i === 0) return;
                    if (i > n) delete times[s];
                    else if (!times[s]) times[s] = Date.now();
                });
                order.stage = stage;
                order.stageAt = times;
                order.done = stage === "delivered";
            }
            const movedOn = stage && STAGES.indexOf(stage) > STAGES.indexOf(before) ? stage : null;
            let newlyPaid = false;
            if ("paid" in data) {
                newlyPaid = Boolean(data.paid) && !order.paid;
                order.paid = Boolean(data.paid);
                order.paidAt = order.paid ? (newlyPaid ? Date.now() : order.paidAt || Date.now()) : null;
                if (order.paid && !order.counted) await countSale(order, 1);
                if (!order.paid && order.counted) await countSale(order, -1);
                if (order.paid && !order.itemsCounted) await countItems(order, 1);
                if (!order.paid && order.itemsCounted) await countItems(order, -1);
                if (newlyPaid) await takeStock(order);
                if (!order.paid) await returnStock(order);
            }
            await redis("HSET", "orders", id, JSON.stringify(order));
            let notified = false;
            if (newlyPaid && order.pushId) {
                const fr = (await langOf("push", order.pushId)) === "fr";
                const amount = `GH₵${Number(order.total || 0).toFixed(2)}`;
                notified = await sendToOne("push", order.pushId, {
                    title: fr ? `Paiement reçu · ${order.code}` : `Payment received · ${order.code}`,
                    body: fr ? `Nous avons bien reçu vos ${amount}. Nous préparons votre commande.`
                        : `We've received your ${amount}. We're getting your order ready.`,
                    url: "/#orders",
                    tag: `paid-${order.code}`
                }, { urgency: "high" }).catch(() => false);
            }
            if (movedOn && order.pushId) {
                const fr = (await langOf("push", order.pushId)) === "fr";
                const m = STAGE_MESSAGES[movedOn](order, fr);
                notified = await sendToOne("push", order.pushId, { ...m, url: "/#orders", tag: `stage-${order.code}` }, { urgency: "high" }).catch(() => false);
            }
            return send(res, 200, { ok: true, ...("paid" in data ? { stock: await readStock() } : {}), ticketsSent: order.ticketsSent || {}, paid: Boolean(order.paid), paidAt: order.paidAt || null, stage: stageOf(order), stageAt: order.stageAt || {}, done: Boolean(order.done), notified });
        }
        res.setHeader("Allow", "GET, PUT, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
