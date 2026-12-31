import { useCallback, useEffect, useMemo, useState } from "react";

// Units left and out-of-stock products, set by the owner in the dashboard's STOCK tab (/api/stock).
// Products the owner hasn't counted have left = null and stay available.

const STORE = "amberquill-stock";
export const LOW_STOCK = 5; // "Only 3 left" from this many down

function loadStock() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
        return saved && typeof saved === "object" ? saved : {};
    } catch {
        return {};
    }
}

export function applyStock(products, stock) {
    return products.map(p => {
        const s = stock[String(p.id)];
        const left = Number.isFinite(s?.left) ? s.left : null;
        return { ...p, left, soldOut: p.soldOut || Boolean(s?.out) || left === 0 };
    });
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
