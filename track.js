// Sends anonymous shop activity (views, add to cart, searches, orders…) to the owner dashboard.
// Each browser gets a random visitor number; nothing personal is sent.
const VISITOR = "amberquill-visitor";

function visitorId() {
    try {
        let id = localStorage.getItem(VISITOR);
        if (!id) {
            id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
            localStorage.setItem(VISITOR, id);
        }
        return id;
    } catch {
        return "";
    }
}

const off = () => location.hash === "#admin" || navigator.doNotTrack === "1" || /^(localhost|127\.)/.test(location.hostname);

export function track(type, details = {}) {
    if (off()) return;
    const body = JSON.stringify({ type, visitor: visitorId(), ...details });
    try {
        fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    } catch {
        // Offline: the activity just isn't counted.
    }
}

// One "visit" per browser tab session.
export function trackVisit() {
    try {
        if (sessionStorage.getItem("amberquill-visit")) return;
        sessionStorage.setItem("amberquill-visit", "1");
    } catch { /* still count it */ }
    track("visit", { page: location.hash.replace("#", "") || "home" });
}
