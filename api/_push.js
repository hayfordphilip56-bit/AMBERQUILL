import { createHash } from "node:crypto";
import webpush from "web-push";
import { redis } from "./_store.js";

// Sending push notifications, shared by /api/push (the shop's messages to customers) and
// /api/order (new-order alerts to the owner's phones).
//   "push"        → customers who switched the shop's notifications on
//   "push-owner"  → the owner's own phones, switched on in the dashboard (ORDERS tab)

export const PUBLIC = process.env.VAPID_PUBLIC_KEY || "";
const PRIVATE = process.env.VAPID_PRIVATE_KEY || "";
const SITE = "https://amberquill.vercel.app";
export const pushReady = () => Boolean(PUBLIC && PRIVATE);

// Only the real browser push services, so nobody can make us send requests anywhere else.
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//i;

export const idOf = endpoint => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

export function validSubscription(s) {
    return s && typeof s.endpoint === "string" && s.endpoint.length < 1000 && PUSH_HOSTS.test(s.endpoint) &&
        s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string" &&
        s.keys.p256dh.length < 200 && s.keys.auth.length < 100;
}

export const cleanSubscription = ({ endpoint, keys }) => ({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });

// Send one message to every phone saved in a hash; phones that switched off are removed.
export async function sendToAll(hash, message, { urgency = "normal" } = {}) {
    if (!pushReady()) return { sent: 0, failed: 0, removed: 0 };
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || SITE, PUBLIC, PRIVATE);
    const payload = JSON.stringify(message);
    const all = (await redis("HGETALL", hash)) || [];
    let sent = 0, failed = 0, removed = 0;
    const jobs = [];
    for (let i = 0; i < all.length; i += 2) {
        const id = all[i];
        let entry; try { entry = JSON.parse(all[i + 1]); } catch { continue; }
        jobs.push(webpush.sendNotification(entry.subscription, payload, { TTL: 60 * 60 * 24 * 3, urgency })
            .then(() => { sent++; })
            .catch(async err => {
                // 404 / 410: the phone switched notifications off or the app was removed.
                if (err.statusCode === 404 || err.statusCode === 410) { removed++; await redis("HDEL", hash, id); }
                else failed++;
            }));
        if (jobs.length >= 50) await Promise.all(jobs.splice(0));
    }
    await Promise.all(jobs);
    return { sent, failed, removed };
}

// Send one message to one saved phone (for example, the customer who placed an order).
export async function sendToOne(hash, id, message, { urgency = "normal" } = {}) {
    if (!pushReady() || !id) return false;
    const saved = await redis("HGET", hash, id);
    if (!saved) return false;
    let entry; try { entry = JSON.parse(saved); } catch { return false; }
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || SITE, PUBLIC, PRIVATE);
    try {
        await webpush.sendNotification(entry.subscription, JSON.stringify(message), { TTL: 60 * 60 * 24 * 3, urgency });
        return true;
    } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) await redis("HDEL", hash, id);
        return false;
    }
}

// The language a customer's phone chose when switching notifications on ("en" or "fr").
export async function langOf(hash, id) {
    try { return JSON.parse((await redis("HGET", hash, id)) || "{}").lang === "fr" ? "fr" : "en"; } catch { return "en"; }
}
