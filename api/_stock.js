import { redis, pipeline } from "./_store.js";

// Units left of each product, set by the owner in the dashboard's STOCK tab.
//   Redis hash "stock"     { "1:M": units }      → units of one size; a size that isn't here isn't counted (always available)
//                          { "1": units }        → the whole product, for pieces without sizes
//   Redis hash "stock-off" { productId: "1" }    → marked out of stock by the owner, whatever the count says
// Units come off when the owner confirms an order's payment. The count can go below 0 if more were sold
// than there were; that is shown as 0.

const pairs = flat => { const out = {}; for (let j = 0; j < (flat || []).length; j += 2) out[flat[j]] = flat[j + 1]; return out; };

// { "1": { left: null, sizes: { M: 5, L: 0 }, off: false }, … }; left is only for products counted as a whole.
export async function readStock() {
    const [counts, off] = (await pipeline([["HGETALL", "stock"], ["HGETALL", "stock-off"]])).map(pairs);
    const stock = {};
    const entry = id => (stock[id] ||= { left: null, sizes: {}, off: id in off });
    for (const [field, value] of Object.entries(counts)) {
        const at = field.indexOf(":");
        const units = Math.max(0, Number(value) || 0);
        if (at < 0) entry(field).left = units; else entry(field.slice(0, at)).sizes[field.slice(at + 1)] = units;
    }
    Object.keys(off).forEach(entry);
    return stock;
}

// The commands that save new counts for a product: { left } for the whole product, or { sizes: { M: 5, L: null } }.
// null stops counting. Returns null if something isn't a valid count.
export function countCommands(id, { left, sizes }) {
    const valid = n => n === null || (Number.isInteger(n) && n >= 0 && n <= 9999);
    const set = (field, n) => (n === null ? ["HDEL", "stock", field] : ["HSET", "stock", field, n]);
    const commands = [];
    if (left !== undefined) {
        if (!valid(left)) return null;
        commands.push(set(id, left));
    }
    if (sizes !== undefined) {
        const list = sizes && typeof sizes === "object" ? Object.entries(sizes) : [];
        if (!list.length || list.length > 20 || !list.every(([size, n]) => /^[^:]{1,10}$/.test(size) && valid(n))) return null;
        commands.push(...list.map(([size, n]) => set(`${id}:${size}`, n)));
        // Counting by size replaces a count for the whole product.
        if (list.some(([, n]) => n !== null)) commands.push(["HDEL", "stock", id]);
    }
    return commands;
}

// The order is paid: take its pieces off the count (of their size, or else of the whole product).
// order.stockTaken remembers what was taken, by field of the "stock" hash.
export async function takeStock(order) {
    if (order.stockTaken) return;
    const lines = (order.items || [])
        .map(i => ({ id: i?.id, field: `${i?.id}:${i?.size || ""}`, qty: Math.floor(Number(i?.qty)) }))
        .filter(l => l.id != null && l.qty > 0);
    if (!lines.length) return;
    const fields = [...new Set(lines.flatMap(l => [l.field, String(l.id)]))];
    const counts = await redis("HMGET", "stock", ...fields);
    const counted = new Set(fields.filter((_, n) => counts?.[n] != null));
    const taken = {};
    for (const l of lines) {
        const field = counted.has(l.field) ? l.field : counted.has(String(l.id)) ? String(l.id) : null;
        if (field) taken[field] = (taken[field] || 0) + l.qty;
    }
    if (!Object.keys(taken).length) return;
    await pipeline(Object.entries(taken).map(([field, n]) => ["HINCRBY", "stock", field, -n]));
    order.stockTaken = taken;
}

// The payment was a mistake, or the order was cancelled: put the pieces back.
export async function returnStock(order) {
    const taken = order.stockTaken;
    if (!taken) return;
    const fields = Object.keys(taken);
    const counts = await redis("HMGET", "stock", ...fields);
    await pipeline(fields.filter((_, n) => counts?.[n] != null).map(field => ["HINCRBY", "stock", field, taken[field]]));
    delete order.stockTaken;
}
