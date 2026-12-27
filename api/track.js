import { configured, redis, clean, tooMany, readBody, send } from "./_store.js";
import { deviceOf } from "./_device.js";

// Shop activity for the owner dashboard: visits, product views, add to cart, saves, searches,
// checkouts and orders. Anonymous: a random visitor number from the browser, the kind of device,
// and the rough city from Vercel. No names, emails or phone numbers are stored here.
//   POST /api/track  { type, visitor, product?, productName?, term?, page?, code?, total?, items? }
const TYPES = new Set(["visit", "view", "add", "save", "search", "category", "checkout", "order", "share"]);
const KEEP = 3000;          // newest events kept in the feed
const DAY_TTL = 400 * 864e2; // daily counts are kept about 400 days

export default async function handler(req, res) {
    if (!configured()) return send(res, 503, { error: "not_configured" });
    if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "method" }); }
    try {
        const body = await readBody(req);
        const type = clean(body.type, 20);
        if (!TYPES.has(type)) return send(res, 400, { error: "invalid" });
        if (await tooMany(req, "track", 400)) return send(res, 429, { error: "too_many" });

        const ua = String(req.headers["user-agent"] || "");
        if (/bot|crawl|spider|slurp|preview|lighthouse|headless/i.test(ua)) return send(res, 204, {});
        const city = decodeURIComponent(String(req.headers["x-vercel-ip-city"] || "")).slice(0, 40);
        const country = String(req.headers["x-vercel-ip-country"] || "").slice(0, 2);

        const event = {
            type,
            at: Date.now(),
            visitor: clean(body.visitor, 24),
            device: deviceOf(ua).kind,
            place: [city, country].filter(Boolean).join(", ")
        };
        if (body.product != null) event.product = clean(body.product, 40);
        if (body.productName) event.productName = clean(body.productName, 80);
        if (body.size) event.size = clean(body.size, 8);
        if (body.term) event.term = clean(body.term, 60).toLowerCase();
        if (body.page) event.page = clean(body.page, 40);
        if (body.code) event.code = clean(body.code, 20);
        if (Number.isFinite(Number(body.total))) event.total = Math.max(0, Math.round(Number(body.total)));
        if (Number.isFinite(Number(body.items))) event.items = Math.max(0, Math.round(Number(body.items)));

        // The make of phone, counted once per visitor (all time) for the dashboard's "Phones" chart.
        let newDevice = null;
        if (type === "visit") {
            const d = deviceOf(ua, { model: clean(body.model, 40), osVersion: clean(body.osVersion, 12), screen: clean(body.screen, 16), touch: Number(body.touch) || 0 });
            event.brand = d.brand;
            if (d.model) event.model = d.model;
            if (d.code && d.code !== d.model) event.code = d.code;
            event.os = d.os;
            if (d.osVersion) event.osVersion = d.osVersion;
            if (d.browser) event.browser = d.browser;
            if (event.visitor) newDevice = d;
        }

        const day = new Date(event.at + 0).toISOString().slice(0, 10); // Ghana is on GMT, so UTC days match
        const dayKey = `daily:${day}`;
        await Promise.all([
            redis("LPUSH", "activity", JSON.stringify(event)).then(() => redis("LTRIM", "activity", 0, KEEP - 1)),
            redis("HINCRBY", dayKey, type, 1),
            event.visitor && type === "visit" ? redis("PFADD", `visitors:${day}`, event.visitor) : null,
            type === "order" && event.total ? redis("HINCRBY", dayKey, "sales", event.total) : null,
            newDevice ? redis("SADD", "device-visitors", event.visitor).then(added => added ? Promise.all([
                redis("HINCRBY", "brands", newDevice.brand, 1),
                newDevice.model ? redis("HINCRBY", "models", `${newDevice.brand}|${newDevice.model}`, 1) : null
            ]) : null) : null
        ]);
        await Promise.all([redis("EXPIRE", dayKey, DAY_TTL), type === "visit" ? redis("EXPIRE", `visitors:${day}`, DAY_TTL) : null]);
        return send(res, 204, {});
    } catch (err) {
        console.error(err);
        return send(res, 500, { error: "server" });
    }
}
