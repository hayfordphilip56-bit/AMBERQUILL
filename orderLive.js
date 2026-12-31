import { useEffect, useRef } from "react";
import { fetchStatuses } from "./orderSync.js";

// Keeps the orders on this device up to date with the shop, wherever the customer is in the app
// (the order screen right after checkout, My orders, or just browsing):
//   - while a payment is waiting to be confirmed: every 6 seconds for the first 5 minutes, every 15 seconds
//     up to half an hour, then every minute (so a long wait never uses up the server's limit),
//   - every 45 seconds while an order from the last 2 weeks isn't delivered yet,
//   - straight away when the app comes back to the front, or when a notification about an order arrives.

const STATUS_KEYS = ["paid", "paidAt", "done", "stage", "stageAt", "customerPaid"];

export function mergeStatuses(list, statuses) {
    if (!statuses || !Object.keys(statuses).length) return list;
    let changed = false;
    const next = list.map(o => {
        const s = statuses[o.code];
        if (!s) return o;
        const updated = { ...o, paid: s.paid, paidAt: s.paidAt, done: s.done, stage: s.stage || (s.done ? "delivered" : "received"), stageAt: s.stageAt || {}, customerPaid: Boolean(s.customerPaid) };
        if (!STATUS_KEYS.some(k => JSON.stringify(o[k] ?? null) !== JSON.stringify(updated[k] ?? null))) return o;
        changed = true;
        return updated;
    });
    return changed ? next : list;
}

const waitingForPayment = o => !o.paid && Boolean(o.paymentSent || o.customerPaid);
// How long until the next check, from the most recent payment that is waiting.
export function checkEvery(orders, now = Date.now()) {
    const waits = orders.filter(waitingForPayment).map(o => now - (o.paymentSentAt || o.at || 0));
    if (!waits.length) return 45000;
    const waited = Math.min(...waits);
    return waited < 5 * 60e3 ? 6000 : waited < 30 * 60e3 ? 15000 : 60000;
}
const recentOpen = o => !o.done && Date.now() - (o.at || 0) < 14 * 864e5;

export function useLiveOrders(orders, setOrders) {
    const latest = useRef(orders);
    latest.current = orders;
    const fast = orders.some(waitingForPayment);
    const slow = orders.some(recentOpen);

    useEffect(() => {
        if (!fast && !slow) return;
        let live = true;
        let busy = false;
        async function check() {
            if (busy || document.visibilityState === "hidden") return;
            const codes = latest.current.filter(o => waitingForPayment(o) || recentOpen(o)).map(o => o.code);
            if (!codes.length) return;
            busy = true;
            const statuses = await fetchStatuses(codes);
            busy = false;
            if (live) setOrders(list => mergeStatuses(list, statuses));
        }
        let timer;
        const next = () => { timer = setTimeout(() => { check(); next(); }, checkEvery(latest.current)); };
        check();
        next();
        const onVisible = () => { if (document.visibilityState === "visible") check(); };
        const onMessage = e => { if (e.data?.type === "aq-order-update") check(); };
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", onVisible);
        navigator.serviceWorker?.addEventListener("message", onMessage);
        return () => {
            live = false;
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", onVisible);
            window.removeEventListener("focus", onVisible);
            navigator.serviceWorker?.removeEventListener("message", onMessage);
        };
    }, [fast, slow, setOrders]);
}
