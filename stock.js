import { useCallback, useEffect, useMemo, useState } from "react";

// Units left and out-of-stock products, set by the owner in the dashboard's STOCK tab (/api/stock).
// Counts are per size, or for the whole product when it has no sizes. Anything not counted stays available.

const STORE = "amberquill-stock";
export const LOW_STOCK = 5; // "Only 3 left" from this many down
// Sizes used when a product doesn't list its own.
export const DEFAULT_SIZES = ["M", "L", "XL"];

function loadStock() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
        return saved && typeof saved === "object" ? saved : {};
    } catch {
        return {};
    }
}

// What the counts mean for one product:
//   sizeLeft      units of each counted size
//   left          units of the whole product, or null while a size isn't counted
//   units         everything counted so far
//   soldOutSizes  sizes with none left (or marked sold out in products.json)
//   empty         nothing left to sell
export function stockOf(product, entry) {
    const sizes = Array.isArray(product.sizes) ? product.sizes : DEFAULT_SIZES;
    const closed = Array.isArray(product.soldOutSizes) ? product.soldOutSizes : [];
    const sizeLeft = Object.fromEntries(sizes.filter(s => Number.isFinite(entry?.sizes?.[s])).map(s => [s, entry.sizes[s]]));
    const open = sizes.filter(s => !closed.includes(s));
    const bySize = Object.keys(sizeLeft).length > 0;
    const units = bySize ? open.reduce((sum, s) => sum + (sizeLeft[s] || 0), 0) : Number.isFinite(entry?.left) ? entry.left : 0;
    const left = bySize ? (open.every(s => s in sizeLeft) ? units : null) : Number.isFinite(entry?.left) ? entry.left : null;
    const soldOutSizes = sizes.filter(s => closed.includes(s) || sizeLeft[s] === 0);
    return { sizes, sizeLeft, left, units, soldOutSizes, empty: left === 0 || (sizes.length > 0 && soldOutSizes.length === sizes.length) };
}

export function applyStock(products, stock) {
    return products.map(p => {
        const entry = stock[String(p.id)];
        const { sizeLeft, left, soldOutSizes, empty } = stockOf(p, entry);
        return { ...p, left, sizeLeft, soldOutSizes, soldOut: p.soldOut || Boolean(entry?.out) || empty };
    });
}

// The units a customer can have of this product in this size, or null when it isn't counted.
export function unitsFor(product, size) {
    if (size && size in product.sizeLeft) return product.sizeLeft[size];
    return Object.keys(product.sizeLeft).length ? null : product.left;
}

// The shop's products with their live stock. Checked when the shop opens, when it comes back to the
// front, and every 2 minutes; call refresh() for the latest (e.g. when the cart opens).
export function useStock(catalogue) {
    const [stock, setStock] = useState(loadStock);

    const refresh = useCallback(async () => {
        try {
            const res = await fetch("/api/stock");
            if (!res.ok) return;
            const data = await res.json();
            if (!data?.stock || typeof data.stock !== "object") return;
            setStock(old => (JSON.stringify(old) === JSON.stringify(data.stock) ? old : data.stock));
            try { localStorage.setItem(STORE, JSON.stringify(data.stock)); } catch { /* storage unavailable */ }
        } catch { /* offline: keep the last known stock */ }
    }, []);

    useEffect(() => {
        const check = () => { if (document.visibilityState === "visible") refresh(); };
        check();
        const timer = setInterval(check, 120000);
        document.addEventListener("visibilitychange", check);
        return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); };
    }, [refresh]);

    const products = useMemo(() => applyStock(catalogue, stock), [catalogue, stock]);
    return { products, refresh };
}
