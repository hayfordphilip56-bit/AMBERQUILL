import React, { useState } from "react";
import { Minus, Plus, Check, Ban, RotateCcw } from "lucide-react";
import { LOW_STOCK, stockOf } from "./stock.js";

// STOCK on the dashboard: how many of each product and size are left, and which are out of stock.
// The shop shows the same numbers to customers. Pieces come off by themselves when a payment is confirmed.

const MAX_UNITS = 9999;
const LOW_SIZE = 2; // one size is running low from this many down
const text = n => (n == null ? "" : String(n));

function statusOf(product, entry) {
    const s = stockOf(product, entry);
    if (product.soldOut || entry.off || s.empty) return "out";
    if (Object.values(s.sizeLeft).some(n => n <= LOW_SIZE)) return "low";
    if (s.left == null) return s.units > 0 ? "in" : "none";
    return s.left <= LOW_STOCK ? "low" : "in";
}

function Stepper({ name, value, busy, onChange }) {
    const step = n => onChange(String(Math.min(MAX_UNITS, Math.max(0, (Number(value) || 0) + n))));
    return (
        <div className="stk-stepper">
            <button type="button" onClick={() => step(-1)} disabled={busy || !(Number(value) > 0)} aria-label={`One less ${name}`}><Minus size={15} /></button>
            <input inputMode="numeric" value={value} placeholder="–" disabled={busy} aria-label={`Units of ${name} left`}
                onChange={e => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))} onFocus={e => e.target.select()} />
            <button type="button" onClick={() => step(1)} disabled={busy} aria-label={`One more ${name}`}><Plus size={15} /></button>
        </div>
    );
}

function StockRow({ product, entry, waiting, onSave }) {
    const [draft, setDraft] = useState({}); // only the boxes being changed: { M: "5" } ("" = a product without sizes)
    const [busy, setBusy] = useState(false);
    const s = stockOf(product, entry);
    const boxes = s.sizes.length ? s.sizes : [""];
    const saved = size => text(size ? s.sizeLeft[size] : entry.left);
    const value = size => draft[size] ?? saved(size);
    const changed = boxes.filter(size => value(size) !== saved(size));
    const status = statusOf(product, entry);
    const total = `${s.units} left`;
    const label = { out: "Out of stock", low: s.left != null && s.left <= LOW_STOCK ? `Only ${total}` : total, in: total, none: "Not counted" }[status];
    const uncounted = Object.keys(s.sizeLeft).length ? s.sizes.filter(size => !(size in s.sizeLeft)) : [];
    const waitingUnits = Object.values(waiting).reduce((sum, n) => sum + n, 0);
    const waitingSizes = Object.entries(waiting).filter(([size]) => size).map(([size, n]) => `${n} × ${size}`).join(", ");

    async function save(change) {
        setBusy(true);
        const ok = await onSave(product, change);
        setBusy(false);
        if (ok && !("off" in change)) setDraft({});
    }
    function submit(e) {
        e.preventDefault();
        if (busy || !changed.length) return;
        const number = size => (value(size) === "" ? null : Number(value(size)));
        save(s.sizes.length ? { sizes: Object.fromEntries(changed.map(size => [size, number(size)])) } : { left: number("") });
    }

    return (
        <li className={`stk-row is-${status}`}>
            <img src={product.image} alt="" loading="lazy" />
            <div className="stk-main">
                <div className="stk-top">
                    <b className="stk-name">{product.name}</b>
                    <span className={`stk-pill ${status}`}>{label}</span>
                </div>
                {waitingUnits > 0 && <small className="stk-note">{waitingUnits} wanted in unpaid orders{waitingSizes ? ` (${waitingSizes})` : ""}</small>}
                {entry.off && s.units > 0 && <small className="stk-note">You marked it out of stock. {s.units} still counted.</small>}
                {s.sizes.length > 0 && entry.left != null && <small className="stk-note">You counted {entry.left} for all sizes together. Entering sizes below replaces that.</small>}
                {uncounted.length > 0 && <small className="stk-note">{uncounted.join(", ")} not counted, so customers can order any number.</small>}
                {product.soldOut && <small className="stk-note">Marked sold out in products.json, so it stays out of stock.</small>}
                <form className="stk-form" onSubmit={submit}>
                    {boxes.map(size => (
                        <div key={size} className={`stk-size ${s.sizeLeft[size] === 0 ? "out" : s.sizeLeft[size] <= LOW_SIZE ? "low" : ""}`}>
                            {size && <b>{size}</b>}
                            <Stepper name={size ? `${product.name} size ${size}` : product.name} value={value(size)} busy={busy} onChange={v => setDraft(d => ({ ...d, [size]: v }))} />
                            {size && <small>{s.sizeLeft[size] === 0 ? "Out of stock" : s.sizeLeft[size] <= LOW_SIZE ? "Low" : ""}</small>}
                        </div>
                    ))}
                    <div className="stk-controls">
                        {changed.length > 0 ? (
                            <>
                                <button className="stk-save" disabled={busy}><Check size={14} /> {busy ? "Saving…" : "Save"}</button>
                                <button type="button" className="stk-btn" disabled={busy} onClick={() => setDraft({})}>Cancel</button>
                            </>
                        ) : product.soldOut ? null : entry.off ? (
                            <button type="button" className="stk-btn" disabled={busy} onClick={() => save({ off: false })}><RotateCcw size={13} /> {s.empty ? "Remove mark" : "Back in stock"}</button>
                        ) : s.empty ? (
                            <small className="stk-note">Add units to sell it again</small>
                        ) : (
                            <button type="button" className="stk-btn" disabled={busy} onClick={() => save({ off: true })}><Ban size={13} /> Mark out of stock</button>
                        )}
                    </div>
                </form>
            </div>
        </li>
    );
}

export default function StockView({ stock = {}, orders = [], products, adminKey, matching, onChange }) {
    const [show, setShow] = useState("all");
    const entryOf = p => stock[String(p.id)] || { left: null, sizes: {}, off: false };
    const count = k => products.filter(p => statusOf(p, entryOf(p)) === k).length;
    const low = count("low"), out = count("out"), none = count("none");
    const units = products.reduce((s, p) => s + stockOf(p, entryOf(p)).units, 0);
    const list = matching(products).filter(p => show === "all" || statusOf(p, entryOf(p)) === show);

    // Pieces in orders still waiting for payment: not taken off the count yet.
    const waiting = {};
    orders.filter(o => !o.paid && !o.done).forEach(o => (o.items || []).forEach(i => {
        const row = (waiting[i.id] ||= {});
        row[i.size || ""] = (row[i.size || ""] || 0) + (Number(i.qty) || 0);
    }));

    async function save(product, change) {
        try {
            const res = await fetch(`/api/admin?type=stock&id=${encodeURIComponent(product.id)}`, {
                method: "PUT", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify(change)
            });
            if (!res.ok) throw new Error();
            onChange((await res.json()).stock);
            return true;
        } catch {
            window.alert(`Couldn't save the stock for ${product.name}. Please try again.`);
            return false;
        }
    }

    return (
        <div className="stk-view">
            <div className="ord-stats">
                <div className="adm-card"><p className="adm-label">UNITS LEFT</p><p className="adm-big">{units}</p><p className="adm-sub">in {products.length - none} counted</p></div>
                <div className="adm-card"><p className="adm-label">RUNNING LOW</p><p className="adm-big">{low}</p><p className="adm-sub">{LOW_STOCK} or fewer, or a size at {LOW_SIZE} or fewer</p></div>
                <div className="adm-card"><p className="adm-label">OUT OF STOCK</p><p className="adm-big">{out}</p><p className="adm-sub">can't be ordered</p></div>
            </div>
            <div className="adm-seg ord-filter">
                {[["all", `All (${products.length})`], ["low", `Running low (${low})`], ["out", `Out of stock (${out})`], ["none", `Not counted (${none})`]].map(([k, label]) => (
                    <button key={k} type="button" className={show === k ? "on" : ""} onClick={() => setShow(k)}>{label}</button>
                ))}
            </div>
            <p className="adm-muted stk-hint">Customers see these numbers in the shop. When you confirm an order's payment, its pieces come off by themselves. Leave a box empty to stop counting that size.</p>
            {list.length === 0 ? <p className="admin-empty">Nothing here.</p> : (
                <ul className="stk-list">
                    {list.map(p => <StockRow key={p.id} product={p} entry={entryOf(p)} waiting={waiting[p.id] || {}} onSave={save} />)}
                </ul>
            )}
        </div>
    );
}
