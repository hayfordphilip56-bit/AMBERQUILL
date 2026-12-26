import React, { useEffect, useMemo, useRef, useState } from "react";
import { Send, Smartphone, Bell, Apple, Monitor, Check } from "lucide-react";

// Pieces of the owner dashboard: animated numbers, the interactive trend chart, the shopping funnel,
// the phones view and the notification composer.

const shortDay = day => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const fullDay = day => new Date(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

// A number that counts up when it appears or changes.
export function CountUp({ value, format = n => Math.round(n).toLocaleString("en-GB"), duration = 700 }) {
    const [shown, setShown] = useState(0);
    const from = useRef(0);
    useEffect(() => {
        const start = performance.now(), a = from.current, b = Number(value) || 0;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(b); from.current = b; return; }
        let raf;
        const step = now => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setShown(a + (b - a) * eased);
            if (p < 1) raf = requestAnimationFrame(step); else from.current = b;
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [value, duration]);
    return <>{format(shown)}</>;
}

// "+12%" / "−5%" against the period before.
export function Delta({ now, before }) {
    if (!before && !now) return <span className="adm-delta flat">—</span>;
    if (!before) return <span className="adm-delta up">new</span>;
    const pct = Math.round(((now - before) / before) * 100);
    return <span className={`adm-delta ${pct > 0 ? "up" : pct < 0 ? "down" : "flat"}`}>{pct > 0 ? "▲" : pct < 0 ? "▼" : ""} {Math.abs(pct)}%</span>;
}

// A tiny line for a tile.
export function Sparkline({ values }) {
    if (values.length < 2) return null;
    const max = Math.max(1, ...values);
    const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - (v / max) * 26}`).join(" ");
    return <svg className="adm-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} /></svg>;
}

// Area chart for the last 30 days. Hover or drag a finger across it to read each day.
export function TrendChart({ daily, metrics }) {
    const [metric, setMetric] = useState(metrics[0][0]);
    const [hover, setHover] = useState(null);
    const box = useRef(null);
    const rows = useMemo(() => [...daily].reverse(), [daily]); // oldest → newest
    const m = metrics.find(x => x[0] === metric);
    const values = rows.map(r => r[metric] || 0);
    const max = Math.max(1, ...values);
    const W = 600, H = 200, n = Math.max(1, rows.length - 1);
    const x = i => (i / n) * W;
    const y = v => H - 12 - (v / max) * (H - 30);
    const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const area = `${line} L${W},${H} L0,${H} Z`;
    const total = values.reduce((s, v) => s + v, 0);

    function pick(clientX) {
        const r = box.current.getBoundingClientRect();
        const i = Math.round(((clientX - r.left) / r.width) * n);
        setHover(Math.max(0, Math.min(rows.length - 1, i)));
    }

    const h = hover != null ? rows[hover] : null;
    return (
        <section className="adm-card adm-trend">
            <div className="adm-card-head">
                <div>
                    <p className="adm-label">LAST 30 DAYS</p>
                    <p className="adm-big">{h ? m[2](h[metric] || 0) : m[2](total)}</p>
                    <p className="adm-sub">{h ? `${m[1]} on ${fullDay(h.day)}` : `${m[1]} in total`}</p>
                </div>
                <div className="adm-seg" role="group" aria-label="Show on chart">
                    {metrics.map(([key, label]) => (
                        <button key={key} className={metric === key ? "on" : ""} aria-pressed={metric === key} onClick={() => setMetric(key)}>{label}</button>
                    ))}
                </div>
            </div>
            <div className="adm-chart" ref={box}
                onMouseMove={e => pick(e.clientX)} onMouseLeave={() => setHover(null)}
                onTouchStart={e => pick(e.touches[0].clientX)} onTouchMove={e => pick(e.touches[0].clientX)} onTouchEnd={() => setHover(null)}>
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${m[1]} per day, last 30 days`}>
                    <defs>
                        <linearGradient id="adm-fill" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stopColor="currentColor" stopOpacity=".18" />
                            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {[0.25, 0.5, 0.75].map(f => <line key={f} className="adm-grid" x1="0" x2={W} y1={H * f} y2={H * f} />)}
                    <path key={metric} className="adm-area" d={area} />
                    <path key={`${metric}-l`} className="adm-line" d={line} />
                    {h && <>
                        <line className="adm-cross" x1={x(hover)} x2={x(hover)} y1="0" y2={H} />
                        <circle className="adm-dot" cx={x(hover)} cy={y(values[hover])} r="5" />
                    </>}
                </svg>
                {h && (
                    <div className="adm-tip" style={{ left: `${(hover / n) * 100}%` }}>
                        <b>{shortDay(h.day)}</b>
                        <span>{h.visitors || 0} visitors · {h.view || 0} views · {h.order || 0} {h.order === 1 ? "order" : "orders"}</span>
                    </div>
                )}
            </div>
            <div className="adm-axis"><span>{rows[0] && shortDay(rows[0].day)}</span><span>Today</span></div>
        </section>
    );
}

// Visit → view → cart → checkout → order, with how many carry on at each step.
export function Funnel({ steps }) {
    const top = Math.max(1, ...steps.map(s => s[1]));
    return (
        <section className="adm-card adm-funnel">
            <p className="adm-label">SHOPPING JOURNEY</p>
            <ol>
                {steps.map(([label, value], i) => {
                    const prev = i ? steps[i - 1][1] : 0;
                    return (
                        <li key={label}>
                            <div className="adm-funnel-text">
                                <span>{label}</span>
                                <b>{value.toLocaleString("en-GB")}</b>
                                {i > 0 && <small>{!prev ? "—" : value > prev ? `${(value / prev).toFixed(1)} each` : `${Math.round((value / prev) * 100)}% carried on`}</small>}
                            </div>
                            <div className="adm-funnel-bar" style={{ "--w": `${Math.max(4, (value / top) * 100)}%` }}><i /></div>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

// A ring chart; hovering a slice or a row highlights it.
const RING_COLORS = ["#1b1b18", "#a38e70", "#6f6758", "#c9b99c", "#3d3a33", "#8a7b63", "#d9cdb6", "#555048", "#b5a283", "#e8dfcd"];

function brandIcon(brand) {
    if (/Apple|Mac/.test(brand)) return Apple;
    if (/PC|Chromebook|Linux/.test(brand)) return Monitor;
    return Smartphone;
}

export function PhonesView({ devices, users, activity }) {
    const [active, setActive] = useState(null);
    const brands = devices?.brands || [];
    const models = devices?.models || [];
    const total = brands.reduce((s, b) => s + b.count, 0);

    // Phones customers have signed in on.
    const signedIn = useMemo(() => {
        const counts = new Map();
        for (const u of users || []) for (const d of u.devices || []) counts.set(d.brand, (counts.get(d.brand) || 0) + 1);
        return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    }, [users]);

    // Operating systems among recent visits.
    const systems = useMemo(() => {
        const counts = new Map();
        for (const e of activity || []) if (e.type === "visit" && e.os) counts.set(e.os, (counts.get(e.os) || 0) + 1);
        return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    }, [activity]);

    // Ring slices.
    let angle = -Math.PI / 2;
    const slices = brands.slice(0, 10).map((b, i) => {
        const a = (b.count / Math.max(1, total)) * Math.PI * 2;
        const start = angle; angle += a;
        const large = a > Math.PI ? 1 : 0;
        const r = 80, cx = 100, cy = 100;
        const p = t => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
        const [x1, y1] = p(start), [x2, y2] = p(start + Math.min(a, Math.PI * 2 - 0.0001));
        return { ...b, color: RING_COLORS[i % RING_COLORS.length], d: `M${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2}` };
    });
    const focus = slices.find(s => s.brand === active);

    if (!total && !signedIn.length) {
        return (
            <section className="adm-card adm-empty-card">
                <Smartphone size={28} />
                <h3>No phones counted yet</h3>
                <p>From now on, each new visitor's phone make (Samsung, Tecno, iPhone…) is counted here once. On Android Chrome we also see the model; iPhones only say "iPhone".</p>
            </section>
        );
    }

    return (
        <div className="adm-phones">
            <section className="adm-card adm-ring-card">
                <p className="adm-label">PHONES & COMPUTERS · ALL VISITORS</p>
                <div className="adm-ring-wrap">
                    <svg viewBox="0 0 200 200" className="adm-ring" role="img" aria-label="Visitors by phone make">
                        {slices.map(s => (
                            <path key={s.brand} d={s.d} stroke={s.color} className={active && active !== s.brand ? "dim" : ""}
                                onMouseEnter={() => setActive(s.brand)} onMouseLeave={() => setActive(null)} onClick={() => setActive(a => a === s.brand ? null : s.brand)} />
                        ))}
                        <text x="100" y="96" className="adm-ring-num">{focus ? focus.count : total}</text>
                        <text x="100" y="118" className="adm-ring-cap">{focus ? focus.brand : "devices"}</text>
                    </svg>
                    <ul className="adm-legend-list">
                        {slices.map(s => {
                            const Icon = brandIcon(s.brand);
                            return (
                                <li key={s.brand} className={active === s.brand ? "on" : ""} onMouseEnter={() => setActive(s.brand)} onMouseLeave={() => setActive(null)}>
                                    <i style={{ background: s.color }} />
                                    <Icon size={14} />
                                    <span>{s.brand}</span>
                                    <b>{Math.round((s.count / total) * 100)}%</b>
                                    <small>{s.count}</small>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </section>

            <section className="adm-card">
                <p className="adm-label">SIGNED-IN CUSTOMERS' PHONES</p>
                {signedIn.length === 0 ? <p className="adm-muted">Shows once customers sign in (counted from their next sign-in on each phone).</p> : (
                    <ul className="adm-bars">
                        {signedIn.map(([brand, count]) => (
                            <li key={brand}><span>{brand}</span><span className="adm-bar"><i style={{ width: `${(count / signedIn[0][1]) * 100}%` }} /></span><b>{count}</b></li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="adm-card">
                <p className="adm-label">TOP MODELS</p>
                {models.length === 0 ? <p className="adm-muted">Android Chrome phones report their model, e.g. "SM-A155F". None yet.</p> : (
                    <ul className="adm-bars">
                        {models.slice(0, 12).map(m => (
                            <li key={`${m.brand}|${m.model}`}><span>{m.brand} <small>{m.model}</small></span><span className="adm-bar"><i style={{ width: `${(m.count / models[0].count) * 100}%` }} /></span><b>{m.count}</b></li>
                        ))}
                    </ul>
                )}
            </section>

            {systems.length > 0 && (
                <section className="adm-card">
                    <p className="adm-label">SYSTEMS · RECENT VISITS</p>
                    <div className="adm-chips">
                        {systems.map(([os, count]) => <span key={os}>{os} <b>{count}</b></span>)}
                    </div>
                </section>
            )}
        </div>
    );
}

// Write and send a notification to everyone who switched them on, with a preview of how it looks.
const LINKS = [["/", "Home page"], ["/#tops", "Tops"], ["/#hoodies", "Hoodies"], ["/#joggers", "Joggers"]];

export function NotifyView({ push, products, adminKey, onSent }) {
    const [form, setForm] = useState({ title: "", body: "", url: "/" });
    const [state, setState] = useState("idle"); // idle | sending | done | error
    const [result, setResult] = useState(null);
    const ready = push?.ready;
    const subscribers = push?.subscribers || 0;
    const update = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

    async function sendIt(e) {
        e.preventDefault();
        if (!form.title.trim() || !form.body.trim()) return;
        if (!window.confirm(`Send "${form.title}" to ${subscribers} ${subscribers === 1 ? "phone" : "phones"}? It can't be taken back.`)) return;
        setState("sending");
        try {
            const res = await fetch("/api/push?send=1", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify(form) });
            if (!res.ok) throw new Error();
            setResult(await res.json());
            setState("done");
            setForm({ title: "", body: "", url: "/" });
            onSent?.();
        } catch {
            setState("error");
        }
    }

    return (
        <div className="adm-notify">
            <section className="adm-card adm-notify-head">
                <Bell size={20} />
                <div>
                    <p className="adm-big"><CountUp value={subscribers} /></p>
                    <p className="adm-sub">{subscribers === 1 ? "phone has" : "phones have"} notifications on</p>
                </div>
            </section>

            {!ready ? (
                <section className="adm-card admin-setup">
                    <h3>Switch on notifications (one-time setup)</h3>
                    <ol>
                        <li>On your computer, open a terminal in the project folder and run <code>npx web-push generate-vapid-keys</code>. It prints a <b>Public Key</b> and a <b>Private Key</b>. Keep the private one secret.</li>
                        <li>On <b>vercel.com</b>, open the project's <b>Settings › Environment Variables</b> and add <b>VAPID_PUBLIC_KEY</b> and <b>VAPID_PRIVATE_KEY</b> with those two values.</li>
                        <li>Go to <b>Deployments</b> and click <b>Redeploy</b>. The Notifications switch then appears for customers on the account page and in the menu.</li>
                    </ol>
                </section>
            ) : (
                <div className="adm-notify-grid">
                    <form className="adm-card adm-compose" onSubmit={sendIt}>
                        <p className="adm-label">NEW NOTIFICATION</p>
                        <label><span className="adm-field">Title <small>{form.title.length}/60</small></span><input value={form.title} onChange={update("title")} maxLength={60} placeholder="New drop: Quarter Zip" /></label>
                        <label><span className="adm-field">Message <small>{form.body.length}/180</small></span><textarea rows={3} value={form.body} onChange={update("body")} maxLength={180} placeholder="Just landed in M, L and XL. Tap to shop before it's gone." /></label>
                        <label>Opens
                            <select value={form.url} onChange={update("url")}>
                                {LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                <optgroup label="A product">
                                    {products.map(p => <option key={p.id} value={`/#product-${p.id}`}>{p.name}</option>)}
                                </optgroup>
                            </select>
                        </label>
                        <button className="checkout" disabled={state === "sending" || !subscribers || !form.title.trim() || !form.body.trim()}>
                            <Send size={15} /> {state === "sending" ? "SENDING…" : `SEND TO ${subscribers} ${subscribers === 1 ? "PHONE" : "PHONES"}`}
                        </button>
                        {!subscribers && <p className="adm-muted">Nobody has switched notifications on yet.</p>}
                        {state === "done" && result && <p className="adm-ok" role="status"><Check size={14} /> Sent to {result.sent}{result.removed ? ` · ${result.removed} switched off and removed` : ""}{result.failed ? ` · ${result.failed} failed` : ""}</p>}
                        {state === "error" && <p className="form-error" role="alert">Couldn't send it. Please try again.</p>}
                    </form>

                    <div className="adm-preview" aria-label="Preview">
                        <p className="adm-label">PREVIEW</p>
                        <div className="adm-phone">
                            <div className="adm-phone-time">{new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</div>
                            <div className="adm-toast">
                                <img src="/icons/icon-192.png" alt="" />
                                <div>
                                    <p><b>{form.title || "Your title"}</b><span>now</span></p>
                                    <p>{form.body || "Your message appears here."}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {push?.sent?.length > 0 && (
                <section className="adm-card">
                    <p className="adm-label">SENT</p>
                    <ul className="adm-sent">
                        {push.sent.map(s => (
                            <li key={s.at}>
                                <div><b>{s.title}</b><p>{s.body}</p></div>
                                <small>{new Date(s.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {s.sent} delivered</small>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
