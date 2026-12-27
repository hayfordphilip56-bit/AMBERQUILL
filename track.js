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

const off = () => location.pathname === "/owner" || navigator.doNotTrack === "1" || /^(localhost|127\.)/.test(location.hostname);

export function track(type, details = {}) {
    if (off()) return;
    const body = JSON.stringify({ type, visitor: visitorId(), ...details });
    try {
        fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    } catch {
        // Offline: the activity just isn't counted.
    }
}

// The phone's model code, e.g. "SM-A155F" (Android Chrome tells pages this when asked; iPhones
// and other browsers don't, and the dashboard then goes by the browser's description).
let modelCode;
export async function deviceModel() {
    if (modelCode !== undefined) return modelCode;
    try {
        const hints = await navigator.userAgentData?.getHighEntropyValues?.(["model"]);
        modelCode = String(hints?.model || "").slice(0, 40);
    } catch { modelCode = ""; }
    return modelCode;
}

// One "visit" per browser tab session.
export async function trackVisit() {
    try {
        if (sessionStorage.getItem("amberquill-visit")) return;
        sessionStorage.setItem("amberquill-visit", "1");
    } catch { /* still count it */ }
    track("visit", { page: location.hash.replace("#", "") || "home", model: await deviceModel() });
}
