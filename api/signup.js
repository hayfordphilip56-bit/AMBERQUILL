import { configured, redis, clean, readBody, send } from "./_store.js";
import { deviceOf } from "./_device.js";
import { PROJECT, signedInUser } from "./_auth.js";

// Records each customer account, how they sign in and the phones they use, for the owner dashboard.
//   POST /api/signup  with header  Authorization: Bearer <Firebase ID token>
// The token is checked against Google's public keys, so nobody can add fake sign-ups.

// How the customer signed in (Firebase's name → what the dashboard shows).
const PROVIDERS = { "google.com": "Google", password: "Email and password", phone: "Phone number", "apple.com": "Apple", "facebook.com": "Facebook", emailLink: "Email link" };

export default async function handler(req, res) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return send(res, 405, { error: "method" });
    }
    if (!configured() || !PROJECT) return send(res, 503, { error: "not_configured" });

    if (!req.headers.authorization) return send(res, 401, { error: "no_token" });
    const claims = await signedInUser(req);
    if (!claims) return send(res, 401, { error: "bad_token" });

    const uid = clean(claims.sub, 128);
    if (!uid) return send(res, 401, { error: "bad_token" });

    try {
        const body = await readBody(req);
        const now = Date.now();
        const d = deviceOf(req.headers["user-agent"], {
            model: clean(body.model, 40), osVersion: clean(body.osVersion, 12), screen: clean(body.screen, 16), touch: Number(body.touch) || 0
        });
        const method = PROVIDERS[claims.firebase?.sign_in_provider] || "Other";
        const device = { brand: d.brand, model: d.model, code: d.code, os: d.os, osVersion: d.osVersion, browser: d.browser, kind: d.kind, method, first: now, last: now };
        const user = {
            id: uid,
            name: clean(claims.name, 80),
            email: clean(claims.email, 120),
            phone: clean(claims.phone_number, 20),
            provider: method,
            methods: [method],
            at: (Number(claims.auth_time) || Math.floor(now / 1000)) * 1000,
            lastAt: now,
            lastMethod: method,
            visits: 1,
            devices: [device]
        };
        // HSETNX: only the first time this account is seen.
        const added = await redis("HSETNX", "users", uid, JSON.stringify(user));
        // Seen before: note this visit, how they signed in, and this phone (new, or seen again).
        if (!added) {
            const saved = JSON.parse((await redis("HGET", "users", uid)) || "{}");
            const same = x => x.brand === device.brand && (x.code || x.model || "") === (device.code || device.model || "") && (x.browser || device.browser) === device.browser;
            const devices = (saved.devices || []).map(x => (same(x) ? { ...x, ...device, first: x.first || saved.at || now } : x));
            if (!devices.some(same)) devices.push(device);
            await redis("HSET", "users", uid, JSON.stringify({
                ...saved,
                name: saved.name || user.name,
                email: saved.email || user.email,
                phone: saved.phone || user.phone,
                methods: [...new Set([...(saved.methods || [saved.provider].filter(Boolean)).map(m => (m === "Email" ? PROVIDERS.password : m)), method])],
                lastAt: now,
                lastMethod: method,
                visits: (saved.visits || 1) + 1,
                devices: devices.sort((x, y) => (y.last || 0) - (x.last || 0)).slice(0, 8)
            }));
        }
        return send(res, 200, { ok: true, new: Boolean(added) });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
