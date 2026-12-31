// Order reports waiting to reach the shop's server. Each one is saved on the phone first and only
// removed once the server says it arrived, so an order isn't lost when the internet drops.
//   { action: "place" | "paid" | "sent", code, at, tries, failed?, ...details }
// Reports for the same order go in the order they happened ("place" first).

const STORE = "amberquill-outbox";
const KEEP = 14 * 864e5;                       // give up after 2 weeks
const WAITS = [5e3, 15e3, 30e3, 60e3];         // after a failed try; then every minute while the app is open
const BUSY_WAIT = 5 * 60e3;                    // the server asked us to slow down

let memory = null;                             // used when the browser won't store anything
function read() {
    if (memory) return memory;
    try {
        const list = JSON.parse(localStorage.getItem(STORE) || "[]");
        return Array.isArray(list) ? list.filter(i => i && i.code && i.action && Date.now() - i.at < KEEP) : [];
    } catch {
        return [];
    }
}
const listeners = new Set();
function write(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list)); memory = null; } catch { memory = list; }
    listeners.forEach(fn => fn());
}
const same = (a, b) => a.code === b.code && a.action === b.action;
const change = (item, fn) => write(read().flatMap(i => (same(i, item) ? fn(i) : [i])));

export function onOutboxChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

// "" = nothing to say, "waiting" = tried and not arrived yet, "failed" = the server won't accept it.
export function deliveryState(code) {
    const mine = read().filter(i => i.code === code);
    return mine.some(i => i.failed) ? "failed" : mine.some(i => i.tries > 0) ? "waiting" : "";
}

// Details added just before sending (this phone's notification address), so saving never waits for them.
let extras = async () => ({});
export function setExtras(fn) { extras = fn; }

async function deliver(item) {
    const { at, tries, failed, ...report } = item;
    const body = JSON.stringify({ ...report, ...(item.action === "place" ? await extras() : {}) });
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    try {
        const res = await fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true, signal: stop.signal });
        return res.status;
    } catch {
        return 0;
    } finally {
        clearTimeout(timer);
    }
}

let sending = false;
let again = false;
let timer = null;
export async function flushOutbox() {
    if (sending) { again = true; return; }
    sending = true;
    clearTimeout(timer);
    let wait = 0;
    try {
        do {
            again = false;
            wait = 0;
            const stuck = new Set(); // orders whose earlier report hasn't arrived: later ones wait their turn
            for (const item of read()) {
                if (item.failed || stuck.has(item.code)) continue;
                const status = await deliver(item);
                if (status >= 200 && status < 300) change(item, () => []);
                else if (status === 400 && item.action === "place") {
                    // Not accepted (e.g. a piece was just taken off sale): the customer is told to use WhatsApp.
                    write(read().filter(i => i.code !== item.code || same(i, item)));
                    change(item, i => [{ ...i, failed: true }]);
                    stuck.add(item.code);
                } else if (status === 400 || status === 404) change(item, () => []); // the shop no longer has this order
                else {
                    stuck.add(item.code);
                    change(item, i => [{ ...i, tries: (i.tries || 0) + 1 }]);
                    wait = Math.max(wait, status === 429 ? BUSY_WAIT : WAITS[Math.min(item.tries || 0, WAITS.length - 1)]);
                }
            }
        } while (again);
    } finally {
        sending = false;
    }
    if (wait) timer = setTimeout(flushOutbox, wait);
}

export function addToOutbox(report) {
    const item = { ...report, at: Date.now(), tries: 0 };
    if (!read().some(i => same(i, item))) write([...read(), item]);
    flushOutbox();
}

// Try again when the app opens, comes back to the front, or gets its internet back.
export function startOutbox() {
    const retry = () => { if (document.visibilityState !== "hidden" && read().some(i => !i.failed)) flushOutbox(); };
    retry();
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
        clearTimeout(timer);
        window.removeEventListener("online", retry);
        document.removeEventListener("visibilitychange", retry);
    };
}
