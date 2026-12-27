// Tells the shop's server about a new order, so the owner sees it in the dashboard and gets a
// notification on their phone. The customer's WhatsApp message stays the real order.
import { getLang } from "./i18n.jsx";
function post(body) {
    try {
        fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
    } catch { /* offline: WhatsApp still has the order */ }
}

// This phone's notification address, if the customer switched the shop's notifications on,
// so they can be told when their payment is confirmed.
async function pushEndpoint() {
    try {
        if (!("serviceWorker" in navigator) || Notification.permission !== "granted") return "";
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = reg && await reg.pushManager.getSubscription();
        return sub?.endpoint || "";
    } catch {
        return "";
    }
}

export async function reportOrder(order) {
    const push = await Promise.race([pushEndpoint(), new Promise(r => setTimeout(() => r(""), 1500))]);
    post({
        action: "place",
        code: order.code,
        method: order.payment?.method,
        items: order.items.map(i => ({ id: i.id, size: i.size || "", qty: i.qty })),
        name: order.delivery.name,
        phone: order.delivery.phone,
        email: order.delivery.email,
        lang: getLang(),
        area: order.delivery.area,
        notes: order.delivery.notes,
        ...(push ? { push } : {})
    });
}

// The customer says they've sent the payment: the owner's phone is told to check and confirm it.
export function reportPaid(code) {
    post({ action: "paid", code });
}

export function reportSent(code) {
    post({ action: "sent", code });
}

// Whether the shop has confirmed payment for these orders: { "AQ-XXXXX": { paid, paidAt, done } }.
export async function fetchStatuses(codes) {
    const list = codes.filter(Boolean).slice(0, 20);
    if (!list.length) return {};
    try {
        const res = await fetch(`/api/order?codes=${encodeURIComponent(list.join(","))}`, { cache: "no-store" });
        if (!res.ok) return {};
        const data = await res.json();
        return data && typeof data.statuses === "object" ? data.statuses : {};
    } catch {
        return {};
    }
}
