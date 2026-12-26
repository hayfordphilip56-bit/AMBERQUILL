import { configured, redis, clean, readBody, send } from "./_store.js";
import { deviceOf } from "./_device.js";
import { PROJECT, signedInUser } from "./_auth.js";

// Records each customer account once, so the owner dashboard can count sign-ups.
//   POST /api/signup  with header  Authorization: Bearer <Firebase ID token>
// The token is checked against Google's public keys, so nobody can add fake sign-ups.

const PROVIDERS = { "google.com": "Google", password: "Email" };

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
        const d = deviceOf(req.headers["user-agent"], clean(body.model, 40));
        const device = { brand: d.brand, model: d.model, os: d.os };
        const user = {
            id: uid,
            name: clean(claims.name, 80),
            email: clean(claims.email, 120),
            provider: PROVIDERS[claims.firebase?.sign_in_provider] || "Other",
            at: (Number(claims.auth_time) || Math.floor(Date.now() / 1000)) * 1000,
            devices: [device]
        };
        // HSETNX: only the first time this account is seen.
        const added = await redis("HSETNX", "users", uid, JSON.stringify(user));
        // A name added just after sign-up (email accounts) fills in a blank one.
        // Signed in again (a name added later, or another phone): update the saved account.
        if (!added) {
            const saved = JSON.parse((await redis("HGET", "users", uid)) || "{}");
            const devices = saved.devices || [];
            const known = devices.some(x => x.brand === device.brand && x.model === device.model);
            if ((!saved.name && user.name) || !known) {
                await redis("HSET", "users", uid, JSON.stringify({
                    ...saved,
                    name: saved.name || user.name,
                    devices: known ? devices : [...devices, device].slice(-5)
                }));
            }
        }
        return send(res, 200, { ok: true, new: Boolean(added) });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
