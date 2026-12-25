import { configured, redis, readBody, send } from "./_store.js";
import { signedInUser } from "./_auth.js";

// Customers' profile pictures (small JPEGs, made on the phone before upload).
//   GET    /api/avatar?u=UID  → the picture
//   POST   /api/avatar        → { image: "data:image/jpeg;base64,..." }  (needs sign-in token)
//   DELETE /api/avatar        → remove your picture                        (needs sign-in token)
const MAX = 220 * 1024; // about 160 KB of picture

export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    try {
        if (req.method === "GET") {
            const uid = String(new URL(req.url, "http://x").searchParams.get("u") || "").slice(0, 128);
            const saved = uid && JSON.parse((await redis("HGET", "avatars", uid)) || "null");
            if (!saved) return send(res, 404, { error: "none" });
            res.statusCode = 200;
            res.setHeader("Content-Type", saved.type);
            // The address changes (?v=…) whenever the picture changes, so it can be kept for a long time.
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            return res.end(Buffer.from(saved.data, "base64"));
        }

        const user = await signedInUser(req);
        if (!user) return send(res, 401, { error: "sign_in" });

        if (req.method === "POST") {
            const { image } = await readBody(req);
            const match = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(image || ""));
            if (!match || match[2].length > MAX) return send(res, 400, { error: "invalid" });
            const at = Date.now();
            await redis("HSET", "avatars", user.sub, JSON.stringify({ type: match[1], data: match[2], at }));
            return send(res, 200, { url: `/api/avatar?u=${encodeURIComponent(user.sub)}&v=${at}` });
        }

        if (req.method === "DELETE") {
            await redis("HDEL", "avatars", user.sub);
            return send(res, 200, { ok: true });
        }

        res.setHeader("Allow", "GET, POST, DELETE");
        return send(res, 405, { error: "method" });
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
