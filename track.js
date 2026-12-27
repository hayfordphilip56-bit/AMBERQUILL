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

// What the phone is, for the owner dashboard: the model code, e.g. "SM-A155F", and Android version
// (Android Chrome tells pages these when asked), plus the screen size, which tells iPhone models apart
// (iPhones never give their model). Nothing that identifies a person.
let info;
export async function deviceInfo() {
    if (info) return info;
    info = {};
    try {
        const hints = await navigator.userAgentData?.getHighEntropyValues?.(["model", "platformVersion"]);
        info.model = String(hints?.model || "").slice(0, 40);
        info.osVersion = String(hints?.platformVersion || "").slice(0, 12);
    } catch { /* not Android Chrome */ }
    try {
        const w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height);
        info.screen = `${w}x${h}@${Math.round(window.devicePixelRatio || 1)}`;
        info.touch = navigator.maxTouchPoints || 0;
    } catch { /* ignore */ }
    return info;
}

// One "visit" per browser tab session.
export async function trackVisit() {
    try {
        if (sessionStorage.getItem("amberquill-visit")) return;
        sessionStorage.setItem("amberquill-visit", "1");
    } catch { /* still count it */ }
    track("visit", { page: location.hash.replace("#", "") || "home", ...(await deviceInfo()) });
}
