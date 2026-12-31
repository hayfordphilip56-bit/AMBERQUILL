import { timingSafeEqual } from "node:crypto";

// Shared helpers for the review, feedback, notification and owner-dashboard functions.
// Data is kept in an Upstash Redis database connected to the Vercel project
// (Vercel → Storage → Upstash Redis). Files starting with "_" are not public URLs.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const configured = () => Boolean(URL_ && TOKEN);

export async function redis(...command) {
    const res = await fetch(URL_, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(command)
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || `Redis error ${res.status}`);
    return data.result;
}

// Many commands in one request (Upstash "pipeline"); returns each command's result in order.
export async function pipeline(commands) {
    if (!commands.length) return [];
    const res = await fetch(`${URL_}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(commands)
    });
    const data = await res.json();
    if (!res.ok || !Array.isArray(data)) throw new Error(data?.error || `Redis error ${res.status}`);
    return data.map(d => (d.error ? null : d.result));
}

// All entries of a hash, newest first.
export async function readAll(key) {
    const values = (await redis("HVALS", key)) || [];
    return values
        .map(v => { try { return JSON.parse(v); } catch { return null; } })
        .filter(Boolean)
        .sort((a, b) => b.at - a.at);
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Trim, collapse and cap a piece of text from a visitor.
export function clean(value, max) {
    return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function cleanMultiline(value, max) {
    return String(value ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
}

// At most `limit` posts per hour, to stop spam: per internet connection, or per `who` when given.
// Many people can share one connection (campus Wi-Fi, mobile networks), so keep connection limits generous.
export async function tooMany(req, kind, limit = 5, who = "") {
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
    const key = `rl:${kind}:${who || ip}:${Math.floor(Date.now() / 3600e3)}`;
    const count = await redis("INCR", key);
    if (count === 1) await redis("EXPIRE", key, 3600);
    return count > limit;
}

export async function readBody(req) {
    if (req.body && typeof req.body === "object") return req.body;
    if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
    return {};
}

// True when the request carries the owner's ADMIN_KEY passcode in the "x-admin-key" header.
export function isAdmin(req) {
    const expected = process.env.ADMIN_KEY || "";
    const given = String(req.headers["x-admin-key"] || "");
    if (!expected || given.length !== expected.length) return false;
    return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export function send(res, status, data) {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(data));
}
