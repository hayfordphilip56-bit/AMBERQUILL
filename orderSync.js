// Tells the shop's server about a new order, so the owner sees it in the dashboard and gets a
// notification on their phone. The customer's WhatsApp message stays the real order.
function post(body) {
    try {
        fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
    } catch { /* offline: WhatsApp still has the order */ }
}

export function reportOrder(order) {
    post({
        action: "place",
        code: order.code,
        method: order.payment?.method,
        items: order.items.map(i => ({ id: i.id, size: i.size || "", qty: i.qty })),
        name: order.delivery.name,
        phone: order.delivery.phone,
        area: order.delivery.area,
        notes: order.delivery.notes
    });
}

export function reportSent(code) {
    post({ action: "sent", code });
}
