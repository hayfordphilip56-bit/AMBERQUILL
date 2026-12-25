import React, { useCallback, useEffect, useState } from "react";
import { X, RefreshCw, Trash2, MessageSquare, Star, Bell, LogOut, Send } from "lucide-react";
import { Stars } from "./reviews.jsx";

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

// Send a notification to every customer who switched them on in Settings.
function SendNotification({ passcode, push }) {
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [url, setUrl] = useState("#home");
    const [state, setState] = useState("");
    if (!push?.ready) {
        return (
            <div className="admin-push">
                <h3><Send size={16} /> SEND A NOTIFICATION</h3>
                <p className="admin-empty">Notifications aren't set up yet. Add VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT in Vercel → Settings → Environment Variables, then redeploy.</p>
            </div>
        );
    }
    async function submit(e) {
        e.preventDefault();
        if (!title.trim()) return;
        if (!confirm(`Send "${title.trim()}" to ${push.subscribers} ${push.subscribers === 1 ? "phone" : "phones"}?`)) return;
        setState("Sending…");
        try {
            const res = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": passcode }, body: JSON.stringify({ title, body, url }) });
            const out = await res.json();
            if (!res.ok) throw new Error();
            setState(`Sent to ${out.sent} ${out.sent === 1 ? "phone" : "phones"}${out.removed ? ` · ${out.removed} old sign-ups removed` : ""}${out.failed ? ` · ${out.failed} failed` : ""}.`);
            setTitle(""); setBody("");
        } catch {
            setState("Couldn't send right now. Please try again.");
        }
    }
    return (
        <form className="admin-push" onSubmit={submit}>
            <h3><Send size={16} /> SEND A NOTIFICATION <span>{push.subscribers} {push.subscribers === 1 ? "customer has" : "customers have"} them on</span></h3>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={60} placeholder="Title, e.g. New drop just landed" aria-label="Notification title" required />
            <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={180} rows={2} placeholder="Message, e.g. Fresh joggers are in. Tap to shop." aria-label="Notification message" />
            <label>Opens
                <select value={url} onChange={e => setUrl(e.target.value)}>
                    <option value="#home">Home</option>
                    <option value="#shop">Shop</option>
                    <option value="#tops">Tops</option>
                    <option value="#joggers">Joggers</option>
                </select>
            </label>
            <button className="checkout" disabled={!push.subscribers || !title.trim()}>SEND</button>
            {state && <p className="admin-push-state" role="status">{state}</p>}
        </form>
    );
}

// Private owner page at amberquill.vercel.app/#admin — see all feedback and reviews.
export default function AdminDashboard() {
    const [open, setOpen] = useState(() => location.hash === "#admin");
    const [key, setKey] = useState(() => { try { return localStorage.getItem(KEY_STORE) || ""; } catch { return ""; } });
    const [typed, setTyped] = useState("");
    const [status, setStatus] = useState("idle"); // idle | loading | ready | wrong | setup | error
    const [setupReason, setSetupReason] = useState("");
    const [data, setData] = useState({ reviews: [], feedback: [] });
    const [lastSeen, setLastSeen] = useState(0);
    const [tab, setTab] = useState("feedback");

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
            setData(body);
            setStatus("ready");
        } catch {
            setStatus("error");
        }
    }, []);

    useEffect(() => { if (open && key) load(key); }, [open, key, load]);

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
        setData({ reviews: [], feedback: [] });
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
    const fbRatings = data.feedback.map(f => f.rating).filter(Boolean);

    return (
        <div className="admin" role="dialog" aria-modal="true" aria-labelledby="admin-title">
            <div className="admin-inner">
                <header className="admin-head">
                    <div>
                        <p className="eyebrow">AMBERQUILL · PRIVATE</p>
                        <h1 id="admin-title">Owner dashboard</h1>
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

                {(status === "ready" || (status === "loading" && (data.reviews.length || data.feedback.length))) && (
                    <>
                        <div className="admin-stats">
                            <div className="admin-stat"><MessageSquare size={18} /><b>{data.feedback.length}</b><span>Feedback{fbRatings.length ? ` · app rated ${avg(fbRatings)}★ by ${fbRatings.length}` : ""}</span></div>
                            <div className="admin-stat"><Star size={18} /><b>{data.reviews.length}</b><span>Reviews{data.reviews.length ? ` · avg ${avg(data.reviews.map(r => r.rating))}★` : ""}</span></div>
                            <div className={`admin-stat ${newFeedback + newReviews ? "has-new" : ""}`}><Bell size={18} /><b>{newFeedback + newReviews}</b><span>New since your last visit</span></div>
                        </div>

                        <SendNotification passcode={key} push={data.push} />

                        <div className="admin-tabs" role="tablist">
                            <button role="tab" aria-selected={tab === "feedback"} className={tab === "feedback" ? "on" : ""} onClick={() => setTab("feedback")}>
                                FEEDBACK ({data.feedback.length}){newFeedback > 0 && <i>{newFeedback} new</i>}
                            </button>
                            <button role="tab" aria-selected={tab === "reviews"} className={tab === "reviews" ? "on" : ""} onClick={() => setTab("reviews")}>
                                REVIEWS ({data.reviews.length}){newReviews > 0 && <i>{newReviews} new</i>}
                            </button>
                        </div>

                        {tab === "feedback" && (
                            data.feedback.length === 0 ? <p className="admin-empty">No feedback yet. It will appear here as soon as a customer sends some.</p> : (
                                <ul className="admin-list">
                                    {data.feedback.map(f => {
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

                        {tab === "reviews" && (
                            data.reviews.length === 0 ? <p className="admin-empty">No reviews yet. They'll appear here and on the product pages.</p> : (
                                <ul className="admin-list">
                                    {data.reviews.map(r => (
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
