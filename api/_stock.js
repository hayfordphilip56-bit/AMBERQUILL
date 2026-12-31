import { redis, pipeline } from "./_store.js";

// Units left of each product, set by the owner in the dashboard's STOCK tab.
//   Redis hash "stock"     { productId: units }  → a product that isn't here isn't counted (always available)
//   Redis hash "stock-off" { productId: "1" }    → marked out of stock by the owner, whatever the count says
// Units come off when the owner confirms an order's payment. The count can go below 0 if more were sold
// than there were; that is shown as 0.

const pairs = flat => { const out = {}; for (let j = 0; j < (flat || []).length; j += 2) out[flat[j]] = flat[j + 1]; return out; };

// { "1": { left: 12, off: false }, … }; left is null when the product isn't counted.
export async function readStock() {
    const [counts, off] = (await pipeline([["HGETALL", "stock"], ["HGETALL", "stock-off"]])).map(pairs);
    const stock = {};
    for (const id of new Set([...Object.keys(counts), ...Object.keys(off)])) {
        stock[id] = { left: id in counts ? Math.max(0, Number(counts[id]) || 0) : null, off: id in off };
    }
    return stock;
}

// The order is paid: take its pieces off the count. order.stockTaken remembers what was taken.
export async function takeStock(order) {
    if (order.stockTaken) return;
    const units = {};
    for (const i of order.items || []) {
        const qty = Math.floor(Number(i?.qty));
        if (i?.id != null && qty > 0) units[i.id] = (units[i.id] || 0) + qty;
    }
    const ids = Object.keys(units);
    if (!ids.length) return;
    const counts = await redis("HMGET", "stock", ...ids);
    const taken = Object.fromEntries(ids.filter((_, n) => counts?.[n] != null).map(id => [id, units[id]]));
    if (!Object.keys(taken).length) return;
    await pipeline(Object.entries(taken).map(([id, n]) => ["HINCRBY", "stock", id, -n]));
    order.stockTaken = taken;
}

// The payment was a mistake, or the order was cancelled: put the pieces back.
export async function returnStock(order) {
    const taken = order.stockTaken;
    if (!taken) return;
    const ids = Object.keys(taken);
    const counts = await redis("HMGET", "stock", ...ids);
    await pipeline(ids.filter((_, n) => counts?.[n] != null).map(id => ["HINCRBY", "stock", id, taken[id]]));
    delete order.stockTaken;
}
