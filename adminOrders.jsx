import React, { useEffect, useState } from "react";
import { Bell, BellOff, Download, Check, Phone, MessageCircle, Trash2, Share, Smartphone, RotateCcw, BadgeCheck, Ticket, ChevronDown, MapPin, Navigation } from "lucide-react";
import { TicketPanel, ticketsSent } from "./adminTicket.jsx";
import { MoneyCard } from "./adminMoney.jsx";
import { BestSellers } from "./adminBest.jsx";
import { keyBytes, getPublicKey, isIos, isApp, supported } from "./notify.jsx";
import { sendTo } from "./checkout.jsx";
import { isKnust } from "./delivery.js";
import { mapLink, directionsLink } from "./deliverySpot.jsx";

// The ORDERS tab of the owner dashboard: every order placed in the shop, new-order alerts on this
// phone, and installing the dashboard as its own app.

const ALERTS_STORE = "amberquill-owner-alerts"; // the endpoint of this phone's alert subscription
const money = n => `GH₵${Number(n || 0).toFixed(2)}`;
const when = at => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function waLink(phone, code) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (digits.startsWith("0")) digits = "233" + digits.slice(1);
    return `https://wa.me/${digits}?text=${encodeURIComponent(`Hi, this is AMBERQUILL about your order ${code}.`)}`;
}

// New-order notifications on this phone.
function useOwnerAlerts(adminKey) {
    const [state, setState] = useState("busy"); // busy | on | off | blocked | install | unsupported | nokeys
    const [note, setNote] = useState("");

    useEffect(() => {
        let live = true;
        (async () => {
            let next;
            const key = await getPublicKey();
            if (!key) next = "nokeys";
            else if (!supported()) next = isIos() && !isApp() ? "install" : "unsupported";
            else if (Notification.permission === "denied") next = "blocked";
            else {
                const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
                const sub = reg && await reg.pushManager.getSubscription().catch(() => null);
                let saved = ""; try { saved = localStorage.getItem(ALERTS_STORE) || ""; } catch { /* ignore */ }
                next = sub && saved === sub.endpoint && Notification.permission === "granted" ? "on" : "off";
            }
            if (live) setState(next);
        })();
        return () => { live = false; };
    }, []);

    async function call(method, body, extra = "") {
        const res = await fetch(`/api/push?owner=1${extra}`, {
            method, headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify(body || {})
        });
        if (!res.ok) throw new Error(String(res.status));
        return res.json().catch(() => ({}));
    }

    async function turnOn() {
        setNote("");
        setState("busy");
        try {
            const permission = await Notification.requestPermission();
            if (permission !== "granted") { setState(permission === "denied" ? "blocked" : "off"); return; }
            const reg = await navigator.serviceWorker.ready;
            const sub = (await reg.pushManager.getSubscription()) ||
                await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(await getPublicKey()) });
            await call("POST", { subscription: sub.toJSON() });
            try { localStorage.setItem(ALERTS_STORE, sub.endpoint); } catch { /* ignore */ }
            setState("on");
            const result = await call("POST", {}, "&test=1").catch(() => null);
            setNote(result?.sent ? "Done. A test alert is on its way to this phone." : "");
        } catch {
            setNote("Couldn't switch alerts on. Check the internet and try again.");
            setState("off");
        }
    }

    async function turnOff() {
        setNote("");
        setState("busy");
        try {
            const reg = await navigator.serviceWorker.getRegistration();
            const sub = reg && await reg.pushManager.getSubscription();
            // Only the owner alerts stop: shop notifications on this phone (if any) stay as they are.
            if (sub) await call("DELETE", { endpoint: sub.endpoint });
            try { localStorage.removeItem(ALERTS_STORE); } catch { /* ignore */ }
            setState("off");
        } catch {
            setNote("Couldn't switch alerts off. Check the internet and try again.");
            setState("on");
        }
    }

    async function test() {
        setNote("Sending…");
        try {
            const result = await call("POST", {}, "&test=1");
            setNote(result.sent ? `Test alert sent to ${result.sent} phone${result.sent === 1 ? "" : "s"}.` : "No phone has alerts switched on.");
        } catch {
            setNote("Couldn't send the test. Check the internet and try again.");
        }
    }

    return { state, note, turnOn, turnOff, test };
}

const ALERT_TEXT = {
    busy: "Checking…",
    on: "On. This phone gets a notification the moment someone places an order.",
    off: "Get a notification on this phone the moment someone places an order.",
    blocked: "Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.",
    install: "On iPhone, install the dashboard on your Home Screen first (below), open it from there, then switch alerts on.",
    unsupported: "This browser can't show notifications. Use Chrome on Android, or Safari on iPhone after installing the dashboard.",
    nokeys: "Notifications aren't set up on Vercel yet (VAPID keys)."
};

// Install the dashboard on the phone's home screen as its own app.
function useInstall() {
    const [prompt, setPrompt] = useState(() => window.__aqInstall || null);
    const [installed, setInstalled] = useState(() => isApp());
    useEffect(() => {
        const onPrompt = e => { e.preventDefault(); setPrompt(e); };
        const onInstalled = () => { setInstalled(true); setPrompt(null); };
        window.addEventListener("beforeinstallprompt", onPrompt);
        window.addEventListener("appinstalled", onInstalled);
        return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
    }, []);
    async function install() {
        if (!prompt) return;
        prompt.prompt();
        const choice = await prompt.userChoice.catch(() => null);
        if (choice?.outcome === "accepted") setInstalled(true);
        setPrompt(null);
    }
    return { prompt, installed, install };
}

function PhoneSetup({ adminKey, ownerPhones }) {
    const alerts = useOwnerAlerts(adminKey);
    const app = useInstall();
    const on = alerts.state === "on";
    const canToggle = on || alerts.state === "off";
    const ios = isIos();

    return (
        <div className="ord-setup">
            <div className="adm-card ord-setup-card">
                <div className="ord-setup-icon">{on ? <Bell size={20} /> : <BellOff size={20} />}</div>
                <div className="ord-setup-text">
                    <p className="adm-label">NEW-ORDER ALERTS</p>
                    <p>{ALERT_TEXT[alerts.state]}</p>
                    {ownerPhones > 0 && <p className="adm-muted">{ownerPhones} phone{ownerPhones === 1 ? "" : "s"} getting alerts.</p>}
                    {alerts.note && <p className="adm-muted" role="status">{alerts.note}</p>}
                    {on && <button type="button" className="ord-link" onClick={alerts.test}>Send a test alert</button>}
                </div>
                {(canToggle || alerts.state === "busy") && (
                    <button type="button" role="switch" aria-checked={on} aria-label="New-order alerts" className={`notify-switch ${on ? "on" : ""}`}
                        disabled={!canToggle} onClick={() => (on ? alerts.turnOff() : alerts.turnOn())}><span /></button>
                )}
            </div>

            <div className="adm-card ord-setup-card">
                <div className="ord-setup-icon">{app.installed ? <Check size={20} /> : <Smartphone size={20} />}</div>
                <div className="ord-setup-text">
                    <p className="adm-label">DASHBOARD APP</p>
                    {app.installed ? (
                        <p>You are using the installed app. Open <b>AQ Owner</b> from your home screen any time.</p>
                    ) : app.prompt ? (
                        <p>Put the dashboard on this phone's home screen as its own app, <b>AQ Owner</b>.</p>
                    ) : ios ? (
                        <p>In Safari, tap <Share size={13} className="ord-inline" /> <b>Share</b>, then <b>Add to Home Screen</b>, then <b>Add</b>. Open <b>AQ Owner</b> from your Home Screen.</p>
                    ) : (
                        <p>In Chrome, tap the <b>⋮</b> menu, then <b>Add to Home screen</b> (or <b>Install app</b>), then <b>Install</b>.</p>
                    )}
                </div>
                {!app.installed && app.prompt && <button type="button" className="ord-install" onClick={app.install}><Download size={15} /> INSTALL</button>}
            </div>
        </div>
    );
}

// received → processing → on delivery → delivered; the owner confirms each step here and the customer sees it in My orders.
const STAGES = [["received", "Received"], ["processing", "Processing"], ["delivery", "On delivery"], ["delivered", "Delivered"]];
const stageOf = o => (STAGES.some(([k]) => k === o.stage) ? o.stage : o.done ? "delivered" : "received");

function StageButtons({ order, onStage }) {
    const current = STAGES.findIndex(([k]) => k === stageOf(order));
    return (
        <div className="ord-chain" role="group" aria-label="Order progress">
            {STAGES.map(([key, label], i) => {
                const at = i === 0 ? order.at : order.stageAt?.[key];
                const reached = i <= current;
                const next = i === current + 1;
                return (
                    <button key={key} type="button" className={`ord-step ${reached ? "done" : ""} ${i === current ? "current" : ""} ${next ? "next" : ""}`}
                        disabled={i === 0 || i === current} onClick={() => onStage(order, key)}
                        aria-label={reached ? `${label}, confirmed` : `Confirm ${label}`}>
                        <span className="ord-step-dot">{reached ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                        <span className="ord-step-label">{label}</span>
                        <small>{reached ? (at ? when(at) : "") : next ? "Tap to confirm" : ""}</small>
                    </button>
                );
            })}
        </div>
    );
}

// One status per order, with what the owner should do next: the card's colour and its summary line.
function statusOf(order) {
    const stage = stageOf(order);
    const i = STAGES.findIndex(([k]) => k === stage);
    if (stage === "delivered") return { tone: "done", label: "Delivered", next: order.paid ? "" : "Payment not confirmed" };
    if (!order.paid && order.customerPaidAt) return { tone: "claimed", label: "Says paid", next: `check ${sendTo(order.method).short} & confirm` };
    if (!order.paid) return { tone: "unpaid", label: "Awaiting payment", next: "" };
    return { tone: "paid", label: `Paid · ${STAGES[i][1]}`, next: `next: ${STAGES[i + 1][1]}` };
}
const initials = name => String(name || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?";

function OrderItem({ order, isNew, onStage, onPaid, onRemove, onEmailed }) {
    const [open, setOpen] = useState(false);
    const [ticket, setTicket] = useState(false);
    const pay = sendTo(order.method);
    const count = order.items.reduce((s, i) => s + i.qty, 0);
    const status = statusOf(order);
    return (
        <li className={`ord-item tone-${status.tone} ${open ? "open" : ""} ${isNew ? "new" : ""}`}>
            <button type="button" className="ord-sum" onClick={() => setOpen(v => !v)} aria-expanded={open}>
                <span className="ord-avatar" aria-hidden="true">{initials(order.name)}</span>
                <span className="ord-sum-main">
                    <span className="ord-name">{order.name || "No name"}{isNew && <span className="admin-new">NEW</span>}</span>
                    <span className="ord-sum-meta"><b className="ord-code">{order.code}</b> · {count} item{count === 1 ? "" : "s"}{order.area ? <> · <MapPin size={11} className="ord-inline" /> {order.area}</> : null}</span>
                    <span className="ord-sum-status"><i className="ord-dot" aria-hidden="true" /><b>{status.label}</b>{status.next && <span> · {status.next}</span>}</span>
                </span>
                <span className="ord-sum-side">
                    <b className="ord-sum-total">{money(order.total)}</b>
                    <small>{when(order.at)}</small>
                    <ChevronDown size={16} className="ord-chev" aria-hidden="true" />
                </span>
            </button>
            {open && <div className="ord-details">
            <div className="ord-flags">
                {order.sent ? <span className="ord-tag sent">DETAILS ON WHATSAPP</span> : <span className="ord-tag unsent">DETAILS NOT FORWARDED</span>}
                {Object.keys(ticketsSent(order)).length > 0 && <span className="ord-tag done">TICKETS EMAILED ✓{Object.keys(ticketsSent(order)).length}</span>}
            </div>
            <div className="ord-body">
                <div>
                    <p className="ord-total">{money(order.total)} <small>{isKnust(order.area) ? "free delivery (KNUST)" : "+ delivery"} · {count} item{count === 1 ? "" : "s"}</small></p>
                    <ul className="ord-lines">
                        {order.items.map((i, n) => <li key={n}>{i.qty} × {i.name}{i.size ? ` (${i.size})` : ""} <span>{money(i.price * i.qty)}</span></li>)}
                    </ul>
                </div>
                <div className="ord-customer">
                    <b>{order.name}</b>
                    <span>{order.phone}</span>
                    {order.email && <span>{order.email}</span>}
                    {order.area && <span>{order.area}</span>}
                    {order.spot && <a className="ord-map" href={mapLink(order.spot)} target="_blank" rel="noopener noreferrer"><MapPin size={14} /> Open in Google Maps <small>within about {order.spot.acc} m</small></a>}
                    {order.spot && <a className="ord-map" href={directionsLink(order.spot)} target="_blank" rel="noopener noreferrer"><Navigation size={14} /> Get directions</a>}
                    {order.paid
                        ? <span className="ord-pay is-paid">Paid by {pay.name}{order.paidAt ? ` · confirmed ${when(order.paidAt)}` : ""}</span>
                        : <span className="ord-pay">Pays by {pay.name} to {pay.number}{order.customerPaidAt ? <b className="ord-claimed"> · says sent {when(order.customerPaidAt)}. Check your {pay.short} messages, then confirm.</b> : ""}</span>}
                    {order.notes && <span className="ord-notes">“{order.notes}”</span>}
                </div>
            </div>
            <StageButtons order={order} onStage={onStage} />
            {!order.paid && !order.done && (
                <button type="button" className="ord-confirm" onClick={() => onPaid(order, true)}><BadgeCheck size={16} /> CONFIRM PAYMENT RECEIVED</button>
            )}
            <div className="admin-actions">
                {order.paid && <button onClick={() => onPaid(order, false)}><RotateCcw size={14} /> Not paid</button>}
                {!order.paid && order.done && <button onClick={() => onPaid(order, true)}><BadgeCheck size={14} /> Paid</button>}
                <button className={ticket ? "on" : ""} onClick={() => setTicket(v => !v)} aria-expanded={ticket}><Ticket size={14} /> Tickets{Object.keys(ticketsSent(order)).length ? ` ✓${Object.keys(ticketsSent(order)).length}` : ""}</button>
                <a href={waLink(order.phone, order.code)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>
                <a href={`tel:${String(order.phone).replace(/[^\d+]/g, "")}`}><Phone size={14} /> Call</a>
                <button onClick={() => onRemove(order)}><Trash2 size={14} /> Delete</button>
            </div>
            {ticket && <TicketPanel order={order} onEmailed={onEmailed} />}
            </div>}
        </li>
    );
}

export function OrdersView({ orders = [], sales = {}, sold = {}, products = [], lastSeen, adminKey, ownerPhones, onChange, onStock, matching }) {
    const [show, setShow] = useState("open"); // open | done | all
    const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
    const today = orders.filter(o => o.at >= startToday.getTime());
    const week = orders.filter(o => o.at >= Date.now() - 7 * 864e5);
    const open = orders.filter(o => !o.done);
    const unpaid = orders.filter(o => !o.paid && !o.done);
    const list = matching(show === "open" ? open : show === "unpaid" ? unpaid : show === "done" ? orders.filter(o => o.done) : orders);
    const sum = l => l.reduce((s, o) => s + Number(o.total || 0), 0);
    // Newest first, grouped by day ("Today", "Yesterday", "24 Dec").
    const dayName = at => {
        const d = new Date(at); d.setHours(0, 0, 0, 0);
        const diff = Math.round((startToday - d) / 864e5);
        return diff === 0 ? "Today" : diff === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    };
    const groups = [];
    [...list].sort((a, b) => b.at - a.at).forEach(o => {
        const name = dayName(o.at);
        const g = groups[groups.length - 1];
        if (g && g.name === name) g.orders.push(o); else groups.push({ name, orders: [o] });
    });
    const needCheck = orders.filter(o => !o.paid && o.customerPaidAt && !o.done).length;

    async function setStage(order, stage) {
        const label = STAGES.find(([k]) => k === stage)[1];
        const forward = STAGES.findIndex(([k]) => k === stage) > STAGES.findIndex(([k]) => k === stageOf(order));
        const question = forward
            ? `Confirm order ${order.code} is now "${label}"?${!order.paid ? "\n\nNote: payment for this order isn't confirmed yet." : ""}\n\nThe customer will see this in My orders.`
            : `Move order ${order.code} back to "${label}"?`;
        if (!window.confirm(question)) return;
        const res = await fetch(`/api/admin?type=order&id=${encodeURIComponent(order.code)}`, {
            method: "PUT", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ stage })
        });
        if (!res.ok) { window.alert("Couldn't update the order. Please try again."); return; }
        const r = await res.json().catch(() => ({}));
        onChange(orders.map(o => (o.code === order.code ? { ...o, stage: r.stage || stage, stageAt: r.stageAt || o.stageAt, done: r.done ?? stage === "delivered" } : o)));
    }

    async function setPaid(order, paid) {
        const question = paid
            ? `Confirm you received ${money(order.total)} from ${order.name} by ${sendTo(order.method).name} for ${order.code}?\n\nCheck your ${sendTo(order.method).short} messages first. The customer will see "Payment confirmed".`
            : `Mark ${order.code} as NOT paid?`;
        if (!window.confirm(question)) return;
        const res = await fetch(`/api/admin?type=order&id=${encodeURIComponent(order.code)}`, {
            method: "PUT", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ paid })
        });
        if (!res.ok) { window.alert("Couldn't update the order. Please try again."); return; }
        const result = await res.json().catch(() => ({}));
        if (result.stock) onStock?.(result.stock);
        onChange(orders.map(o => (o.code === order.code ? { ...o, paid, paidAt: result.paidAt ?? (paid ? Date.now() : null) } : o)));
        if (paid) window.alert(result.notified
            ? `Payment confirmed. ${order.name}'s phone got a notification.`
            : `Payment confirmed. ${order.name} will see it in My orders. They don't have notifications on, so you may want to tell them on WhatsApp too.`);
    }

    // Remember that the ticket was emailed (the email itself is sent from the owner's email app).
    async function ticketEmailed(order, phase) {
        const res = await fetch(`/api/admin?type=order&id=${encodeURIComponent(order.code)}`, {
            method: "PUT", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ ticketSent: phase })
        }).catch(() => null);
        const r = res?.ok ? await res.json().catch(() => ({})) : {};
        onChange(orders.map(o => (o.code === order.code ? { ...o, ticketsSent: r.ticketsSent || { ...ticketsSent(o), [phase]: Date.now() } } : o)));
    }

    async function remove(order) {
        if (!window.confirm(`Delete order ${order.code} from the dashboard? This can't be undone.`)) return;
        const res = await fetch(`/api/admin?type=order&id=${encodeURIComponent(order.code)}`, { method: "DELETE", headers: { "x-admin-key": adminKey } });
        if (!res.ok) { window.alert("Couldn't delete it. Please try again."); return; }
        const r = await res.json().catch(() => ({}));
        if (r.stock) onStock?.(r.stock);
        onChange(orders.filter(o => o.code !== order.code));
    }

    return (
        <div className="ord-view">
            {needCheck > 0 && (
                <button type="button" className="ord-alert" onClick={() => setShow("unpaid")}>
                    <BadgeCheck size={18} /> <span><b>{needCheck} customer{needCheck === 1 ? " says they've" : "s say they've"} paid.</b> Check your MoMo messages and confirm.</span>
                </button>
            )}
            <div className="ord-stats">
                <div className="adm-card"><p className="adm-label">TODAY</p><p className="adm-big">{today.length}</p><p className="adm-sub">{money(sum(today))}</p></div>
                <div className="adm-card"><p className="adm-label">LAST 7 DAYS</p><p className="adm-big">{week.length}</p><p className="adm-sub">{money(sum(week))}</p></div>
                <div className="adm-card"><p className="adm-label">TO HANDLE</p><p className="adm-big">{open.length}</p><p className="adm-sub">not delivered · {unpaid.length} unpaid</p></div>
            </div>

            <MoneyCard orders={orders} sales={sales} />
            <BestSellers orders={orders} sold={sold} products={products} />

            <div className="adm-seg ord-filter">
                {[["open", `To handle (${open.length})`], ["unpaid", `Unpaid (${unpaid.length})`], ["done", "Delivered"], ["all", `All (${orders.length})`]].map(([k, label]) => (
                    <button key={k} className={show === k ? "on" : ""} onClick={() => setShow(k)}>{label}</button>
                ))}
            </div>

            {orders.length === 0 ? (
                <p className="admin-empty">No orders yet. Each order placed in the shop appears here, and on your phone if alerts are on.</p>
            ) : list.length === 0 ? (
                <p className="admin-empty">{show === "open" ? "All orders are handled." : show === "unpaid" ? "Every order is paid." : "Nothing here."}</p>
            ) : (
                <>
                    <p className="adm-muted ord-hint">Tap an order to see its items, contact and steps.</p>
                    {groups.map(g => (
                        <section key={g.name} className="ord-day">
                            <h3 className="ord-day-head"><span>{g.name}</span><small>{g.orders.length} order{g.orders.length === 1 ? "" : "s"} · {money(sum(g.orders))}</small></h3>
                            <ul className="ord-list">
                                {g.orders.map(o => <OrderItem key={o.code} order={o} isNew={o.at > lastSeen} onStage={setStage} onPaid={setPaid} onEmailed={ticketEmailed} onRemove={remove} />)}
                            </ul>
                        </section>
                    ))}
                </>
            )}
            <h3 className="ord-day-head ord-setup-head"><span>This phone</span></h3>
            <PhoneSetup adminKey={adminKey} ownerPhones={ownerPhones} />
            <p className="adm-muted ord-foot">An order from a phone with no internet arrives here when that phone is back online with the shop open. Until then it may only be in your WhatsApp. Orders are kept here for 6 months.</p>
        </div>
    );
}
