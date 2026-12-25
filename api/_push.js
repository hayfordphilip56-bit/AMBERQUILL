// Sending notifications to everyone who switched them on (Settings → Notifications).
// Needs three Vercel environment variables, made once with:  npx web-push generate-vapid-keys
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT (e.g. mailto:you@example.com)
import webpush from "web-push";
import { createHash } from "node:crypto";
import { redis } from "./_store.js";

export const publicKey = () => process.env.VAPID_PUBLIC_KEY || "";
export const pushConfigured = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export const subId = endpoint => createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 32);

export async function countSubscribers() {
    return Number(await redis("HLEN", "push")) || 0;
}

// Sends to every subscriber; removes phones that have switched notifications off or uninstalled.
export async function sendToAll({ title, body, url }) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:owner@amberquill.vercel.app", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    const entries = (await redis("HGETALL", "push")) || [];
    const payload = JSON.stringify({ title, body, url });
    let sent = 0, removed = 0, failed = 0;
    const jobs = [];
    for (let i = 0; i < entries.length; i += 2) {
        const id = entries[i];
        let sub;
        try { sub = JSON.parse(entries[i + 1]).subscription; } catch { continue; }
        jobs.push(webpush.sendNotification(sub, payload, { TTL: 86400, urgency: "normal" })
            .then(() => { sent++; })
            .catch(async err => {
                if (err.statusCode === 404 || err.statusCode === 410) { removed++; await redis("HDEL", "push", id); }
                else failed++;
            }));
    }
    await Promise.all(jobs);
    return { sent, removed, failed };
}
