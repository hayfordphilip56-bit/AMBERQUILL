import React, { useCallback, useEffect, useState } from "react";
import { X, RefreshCw, Trash2, MessageSquare, Star, Bell, LogOut, UserPlus, Search, Smartphone, ShoppingBag } from "lucide-react";
import { Stars } from "./reviews.jsx";
import ActivityView from "./adminActivity.jsx";
import { PhonesView, NotifyView, CountUp } from "./adminViews.jsx";
import { OrdersView } from "./adminOrders.jsx";
import productList from "./products.json";

const KEY_STORE = "amberquill-admin-key";
const SEEN_STORE = "amberquill-admin-seen";
const MOODS = ["", "Poor", "Okay", "Good", "Great", "Love it"];

const when = at => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const avg = list => (list.length ? Math.round((list.reduce((s, x) => s + x, 0) / list.length) * 10) / 10 : 0);

// Turn what a customer typed as contact details into a reply link.
function replyLink(contact) {
    if (!contact) return null;
    if (/@/.test(contact)) return { href: `mailto:${contact}`, label: "Reply by email" };
    let digits = contact.replace(/\D/g, "");
    if (digits.length < 9) return null;
    if (digits.startsWith("0")) digits = "233" + digits.slice(1);
    return { href: `https://wa.me/${digits}`, label: "Reply on WhatsApp" };
}

// Private owner page at amberquill.vercel.app/#admin — see all feedback and reviews.
export default function AdminDashboard() {
    const [open, setOpen] = useState(() => location.hash === "#admin");
    const [key, setKey] = useState(() => { try { return localStorage.getItem(KEY_STORE) || ""; } catch { return ""; } });
    const [typed, setTyped] = useState("");
    const [status, setStatus] = useState("idle"); // idle | loading | ready | wrong | setup | error
    const [setupReason, setSetupReason] = useState("");
    const [data, setData] = useState({ orders: [], reviews: [], feedback: [], users: [], activity: [], daily: [] });
    const [lastSeen, setLastSeen] = useState(0);
    const [tab, setTab] = useState("orders");
    const [query, setQuery] = useState("");
    const [updatedAt, setUpdatedAt] = useState(0);

    useEffect(() => {
        const onHash = () => setOpen(location.hash === "#admin");
        window.addEventListener("hashchange", onHash);
        return () => window.removeEventListener("hashchange", onHash);
    }, []);

    useEffect(() => {
        if (!open) return;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = ""; };
    }, [open]);

    // While the dashboard is open, "Add to Home Screen" installs it as its own app (AQ Owner).
    useEffect(() => {
        if (!open) return;
        const link = document.querySelector('link[rel="manifest"]');
        const title = document.querySelector('meta[name="apple-mobile-web-app-title"]');
        const before = [link?.getAttribute("href"), title?.getAttribute("content")];
        link?.setAttribute("href", "/owner.webmanifest");
        title?.setAttribute("content", "AQ Owner");
        return () => {
            if (before[0]) link?.setAttribute("href", before[0] === "/owner.webmanifest" ? "/manifest.webmanifest" : before[0]);
            if (before[1]) title?.setAttribute("content", before[1] === "AQ Owner" ? "Amberquill" : before[1]);
        };
    }, [open]);

    const load = useCallback(async (passcode) => {
        if (!passcode) return;
        setStatus("loading");
        try {
            const res = await fetch("/api/admin", { headers: { "x-admin-key": passcode }, cache: "no-store" });
            const body = await res.json().catch(() => ({}));
            if (res.status === 401) { setStatus("wrong"); return; }
            if (res.status === 503) { setSetupReason(body.error); setStatus("setup"); return; }
            if (!res.ok) throw new Error();
            let previous = 0;
            try { previous = Number(localStorage.getItem(SEEN_STORE)) || 0; localStorage.setItem(SEEN_STORE, String(Date.now())); } catch { /* ignore */ }
            setLastSeen(l => l || previous);
            setData({ orders: [], users: [], activity: [], daily: [], ...body });
            setUpdatedAt(Date.now());
            setStatus("ready");
        } catch {
            setStatus("error");
        }
    }, []);

    useEffect(() => { if (open && key) load(key); }, [open, key, load]);

    // Live: refresh every minute while the dashboard is open and on screen.
    useEffect(() => {
        if (!open || !key || status !== "ready") return;
        const timer = setInterval(() => { if (document.visibilityState === "visible") load(key); }, 60000);
        return () => clearInterval(timer);
    }, [open, key, status, load]);

    function signIn(e) {
        e.preventDefault();
        const passcode = typed.trim();
        if (!passcode) return;
        try { localStorage.setItem(KEY_STORE, passcode); } catch { /* ignore */ }
        setKey(passcode);
        setTyped("");
    }

    function signOut() {
        try { localStorage.removeItem(KEY_STORE); } catch { /* ignore */ }
        setKey("");
        setStatus("idle");
        setData({ orders: [], reviews: [], feedback: [], users: [], activity: [], daily: [] });
    }

    async function remove(type, item) {
        const what = type === "review" ? `this review by ${item.name}` : "this feedback";
        if (!window.confirm(`Delete ${what}? This can't be undone.`)) return;
        const res = await fetch(`/api/admin?type=${type}&id=${encodeURIComponent(item.id)}`, { method: "DELETE", headers: { "x-admin-key": key } });
        if (res.ok) {
            setData(d => type === "review"
                ? { ...d, reviews: d.reviews.filter(r => r.id !== item.id) }
                : { ...d, feedback: d.feedback.filter(f => f.id !== item.id) });
        } else {
            window.alert("Couldn't delete it. Please try again.");
        }
    }

    function close() {
        history.replaceState(null, "", location.pathname + location.search);
        setOpen(false);
    }

    if (!open) return null;

    const signedIn = key && (status === "ready" || status === "loading" || status === "error");
    const newFeedback = data.feedback.filter(f => f.at > lastSeen).length;
    const newReviews = data.reviews.filter(r => r.at > lastSeen).length;
    const newUsers = data.users.filter(u => u.at > lastSeen).length;
    const newOrders = data.orders.filter(o => o.at > lastSeen).length;
    // Sign-ups in the last N days (1 = since midnight today).
    const signedSince = days => {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const from = days === 1 ? start.getTime() : Date.now() - days * 864e5;
        return data.users.filter(u => u.at >= from).length;
    };
    const fbRatings = data.feedback.map(f => f.rating).filter(Boolean);
    // The search box on the feedback, reviews and sign-ups tabs: any word in any field.
    const matching = list => {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length) return list;
        return list.filter(item => { const text = JSON.stringify(item).toLowerCase(); return words.every(w => text.includes(w)); });
    };

    return (
        <div className="admin" role="dialog" aria-modal="true" aria-labelledby="admin-title">
            <div className="admin-inner">
                <header className="admin-head">
                    <div>
                        <p className="eyebrow">AMBERQUILL · PRIVATE</p>
                        <h1 id="admin-title">Owner dashboard</h1>
                        {status === "ready" && updatedAt > 0 && <p className="adm-live"><i /> LIVE · updated {new Date(updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</p>}
                    </div>
                    <div className="admin-tools">
                        {signedIn && <button onClick={() => load(key)} aria-label="Refresh"><RefreshCw size={18} className={status === "loading" ? "spinning" : ""} /></button>}
                        {signedIn && <button onClick={signOut} aria-label="Sign out"><LogOut size={18} /></button>}
                        <button onClick={close} aria-label="Close dashboard"><X size={20} /></button>
                    </div>
                </header>

                {status === "setup" && (
                    <div className="admin-card admin-setup">
                        <h2>One more step to switch this on</h2>
                        {setupReason === "not_configured" ? (
                            <ol>
                                <li>Open your project on <b>vercel.com</b> and go to the <b>Storage</b> tab.</li>
                                <li>Click <b>Create Database</b>, choose <b>Upstash for Redis</b> (free plan), and connect it to the <b>amberquill</b> project.</li>
                                <li>Then go to <b>Settings › Environment Variables</b> and add <b>ADMIN_KEY</b> with a passcode only you know.</li>
                                <li>Go to <b>Deployments</b> and click <b>Redeploy</b> on the latest one.</li>
                            </ol>
                        ) : (
                            <ol>
                                <li>On <b>vercel.com</b>, open the project's <b>Settings › Environment Variables</b>.</li>
                                <li>Add <b>ADMIN_KEY</b> with a passcode only you know.</li>
                                <li>Go to <b>Deployments</b> and click <b>Redeploy</b> on the latest one.</li>
                            </ol>
                        )}
                        <button className="checkout" onClick={() => load(key)}>CHECK AGAIN</button>
                    </div>
                )}

                {(!key || status === "wrong") && status !== "setup" && (
                    <form className="admin-card admin-login" onSubmit={signIn}>
                        <h2>Sign in</h2>
                        <p>Enter your owner passcode (the ADMIN_KEY you set on Vercel).</p>
                        <label>Passcode<input type="password" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="current-password" autoFocus /></label>
                        {status === "wrong" && <p className="form-error" role="alert">That passcode isn't right. Please try again.</p>}
                        <button className="checkout">OPEN DASHBOARD</button>
                    </form>
                )}

                {status === "error" && <p className="form-error" role="alert">Couldn't load right now. Check the internet and tap refresh.</p>}

                {(status === "ready" || (status === "loading" && (data.orders.length || data.reviews.length || data.feedback.length || data.users.length))) && (
                    <>
                        <div className="admin-signups">
                            <UserPlus size={20} />
                            <div>
                                <b><CountUp value={data.users.length} /></b>
                                <span>{data.users.length === 1 ? "person has" : "people have"} signed up</span>
                            </div>
                            <ul>
                                <li><b>{signedSince(1)}</b> today</li>
                                <li><b>{signedSince(7)}</b> this week</li>
                                <li><b>{signedSince(30)}</b> last 30 days</li>
                                {newUsers > 0 && <li className="is-new"><b>{newUsers}</b> new since last visit</li>}
                            </ul>
                        </div>

                        <div className="admin-stats">
                            <button type="button" className="admin-stat" onClick={() => setTab("orders")}><ShoppingBag size={18} /><b>{data.orders.length}</b><span>Orders{data.orders.length ? ` · ${data.orders.filter(o => !o.done).length} to handle` : ""}</span></button>
                            <div className="admin-stat"><MessageSquare size={18} /><b>{data.feedback.length}</b><span>Feedback{fbRatings.length ? ` · app rated ${avg(fbRatings)}★ by ${fbRatings.length}` : ""}</span></div>
                            <div className="admin-stat"><Star size={18} /><b>{data.reviews.length}</b><span>Reviews{data.reviews.length ? ` · avg ${avg(data.reviews.map(r => r.rating))}★` : ""}</span></div>
                            <div className={`admin-stat ${newOrders + newFeedback + newReviews + newUsers ? "has-new" : ""}`}><Bell size={18} /><b>{newOrders + newFeedback + newReviews + newUsers}</b><span>New since your last visit</span></div>
                        </div>

                        <div className="admin-tabs" role="tablist">
                            <button role="tab" aria-selected={tab === "orders"} className={tab === "orders" ? "on" : ""} onClick={() => setTab("orders")}>
                                ORDERS ({data.orders.length}){newOrders > 0 && <i>{newOrders} new</i>}
                            </button>
                            <button role="tab" aria-selected={tab === "activity"} className={tab === "activity" ? "on" : ""} onClick={() => setTab("activity")}>
                                OVERVIEW
                            </button>
                            <button role="tab" aria-selected={tab === "phones"} className={tab === "phones" ? "on" : ""} onClick={() => setTab("phones")}>
                                PHONES
                            </button>
                            <button role="tab" aria-selected={tab === "notify"} className={tab === "notify" ? "on" : ""} onClick={() => setTab("notify")}>
                                NOTIFY{data.push?.subscribers ? ` (${data.push.subscribers})` : ""}
                            </button>
                            <button role="tab" aria-selected={tab === "feedback"} className={tab === "feedback" ? "on" : ""} onClick={() => setTab("feedback")}>
                                FEEDBACK ({data.feedback.length}){newFeedback > 0 && <i>{newFeedback} new</i>}
                            </button>
                            <button role="tab" aria-selected={tab === "reviews"} className={tab === "reviews" ? "on" : ""} onClick={() => setTab("reviews")}>
                                REVIEWS ({data.reviews.length}){newReviews > 0 && <i>{newReviews} new</i>}
                            </button>
                            <button role="tab" aria-selected={tab === "users"} className={tab === "users" ? "on" : ""} onClick={() => setTab("users")}>
                                SIGN-UPS ({data.users.length}){newUsers > 0 && <i>{newUsers} new</i>}
                            </button>
                        </div>

                        {["orders", "feedback", "reviews", "users"].includes(tab) && (
                            <label className="adm-search">
                                <Search size={15} />
                                <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${tab === "users" ? "sign-ups" : tab}…`} aria-label="Search" />
                            </label>
                        )}

                        {tab === "orders" && <OrdersView orders={data.orders} lastSeen={lastSeen} adminKey={key} ownerPhones={data.push?.ownerPhones || 0} matching={matching} onChange={orders => setData(d => ({ ...d, orders }))} />}
                        {tab === "activity" && <ActivityView data={data} onPhones={() => setTab("phones")} />}
                        {tab === "phones" && <PhonesView devices={data.devices} users={data.users} activity={data.activity} />}
                        {tab === "notify" && <NotifyView push={data.push} products={productList} adminKey={key} onSent={() => load(key)} />}

                        {tab === "feedback" && (
                            data.feedback.length === 0 ? <p className="admin-empty">No feedback yet. It will appear here as soon as a customer sends some.</p> : (
                                <ul className="admin-list">
                                    {matching(data.feedback).map(f => {
                                        const reply = replyLink(f.contact);
                                        return (
                                            <li key={f.id} className={f.at > lastSeen ? "new" : ""}>
                                                <div className="admin-item-top">
                                                    {f.rating ? <span className="admin-mood"><Stars value={f.rating} size={14} /> {MOODS[f.rating]}</span> : <span className="admin-mood muted">No rating</span>}
                                                    {f.at > lastSeen && <span className="admin-new">NEW</span>}
                                                    <span className="admin-date">{when(f.at)}</span>
                                                </div>
                                                {f.message && <p className="admin-text">{f.message}</p>}
                                                <p className="admin-meta">
                                                    {f.name || "Anonymous"}{f.contact && <> · {f.contact}</>}{f.page && <> · from {f.page}</>}
                                                </p>
                                                <div className="admin-actions">
                                                    {reply && <a href={reply.href} target="_blank" rel="noopener noreferrer">{reply.label}</a>}
                                                    <button onClick={() => remove("feedback", f)}><Trash2 size={14} /> Delete</button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )
                        )}

                        {tab === "users" && (
                            data.users.length === 0 ? (
                                <p className="admin-empty">
                                    {data.accounts ? "No sign-ups yet. Each new customer account will appear here." : "Customer accounts aren't switched on yet. Once the Firebase settings are added in Vercel, every sign-up will be counted here."}
                                </p>
                            ) : (
                                <ul className="admin-list">
                                    {matching(data.users).map(u => (
                                        <li key={u.id} className={u.at > lastSeen ? "new" : ""}>
                                            <div className="admin-item-top">
                                                <span className="admin-mood">{u.name || "No name"}</span>
                                                {u.at > lastSeen && <span className="admin-new">NEW</span>}
                                                <span className="admin-date">{when(u.at)}</span>
                                            </div>
                                            <p className="admin-meta">{u.email || "No email shared"} · signed up with {u.provider}</p>
                                            {u.devices?.length > 0 && <p className="admin-meta adm-devices"><Smartphone size={12} /> {u.devices.map(d => d.model ? `${d.brand} ${d.model}` : d.brand).join(" · ")}</p>}
                                            {u.email && <div className="admin-actions"><a href={`mailto:${u.email}`}>Email</a></div>}
                                        </li>
                                    ))}
                                </ul>
                            )
                        )}

                        {tab === "reviews" && (
                            data.reviews.length === 0 ? <p className="admin-empty">No reviews yet. They'll appear here and on the product pages.</p> : (
                                <ul className="admin-list">
                                    {matching(data.reviews).map(r => (
                                        <li key={r.id} className={r.at > lastSeen ? "new" : ""}>
                                            <div className="admin-item-top">
                                                <Stars value={r.rating} size={14} />
                                                {r.at > lastSeen && <span className="admin-new">NEW</span>}
                                                <span className="admin-date">{when(r.at)}</span>
                                            </div>
                                            <p className="admin-product">{r.productName || r.productId}</p>
                                            <p className="admin-text">{r.text}</p>
                                            <p className="admin-meta">{r.name}</p>
                                            <div className="admin-actions">
                                                <a href={`#product-${r.productId}`} onClick={close}>View product</a>
                                                <button onClick={() => remove("review", r)}><Trash2 size={14} /> Delete review</button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
