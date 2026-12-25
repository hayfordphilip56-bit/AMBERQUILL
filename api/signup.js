import { createRemoteJWKSet, jwtVerify } from "jose";
import { configured, redis, clean, send } from "./_store.js";

// Records each customer account once, so the owner dashboard can count sign-ups.
//   POST /api/signup  with header  Authorization: Bearer <Firebase ID token>
// The token is checked against Google's public keys, so nobody can add fake sign-ups.
const PROJECT = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
const KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

const PROVIDERS = { "google.com": "Google", password: "Email" };

export default async function handler(req, res) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return send(res, 405, { error: "method" });
    }
    if (!configured() || !PROJECT) return send(res, 503, { error: "not_configured" });

    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return send(res, 401, { error: "no_token" });

    let claims;
    try {
        ({ payload: claims } = await jwtVerify(token, KEYS, {
            issuer: `https://securetoken.google.com/${PROJECT}`,
            audience: PROJECT
        }));
    } catch {
        return send(res, 401, { error: "bad_token" });
    }

    const uid = clean(claims.sub, 128);
    if (!uid) return send(res, 401, { error: "bad_token" });

    try {
        const user = {
            id: uid,
            name: clean(claims.name, 80),
            email: clean(claims.email, 120),
            provider: PROVIDERS[claims.firebase?.sign_in_provider] || "Other",
            at: (Number(claims.auth_time) || Math.floor(Date.now() / 1000)) * 1000
        };
        // HSETNX: only the first time this account is seen.
        const added = await redis("HSETNX", "users", uid, JSON.stringify(user));
        // A name added just after sign-up (email accounts) fills in a blank one.
        if (!added && user.name) {
            const saved = JSON.parse((await redis("HGET", "users", uid)) || "{}");
            if (!saved.name) await redis("HSET", "users", uid, JSON.stringify({ ...saved, name: user.name }));
        }
        return send(res, 200, { ok: true, new: Boolean(added) });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
