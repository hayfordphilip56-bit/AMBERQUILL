import React, { useState } from "react";
import { Minus, Plus, Check, Ban, RotateCcw } from "lucide-react";
import { LOW_STOCK } from "./stock.js";

// STOCK on the dashboard: how many of each product are left, and which are out of stock.
// The shop shows the same numbers to customers. Pieces come off by themselves when a payment is confirmed.

const MAX_UNITS = 9999;

function statusOf(product, s) {
    if (product.soldOut || s.off || s.left === 0) return "out";
    if (s.left == null) return "none";
    return s.left <= LOW_STOCK ? "low" : "in";
}

function StockRow({ product, entry, waiting, onSave }) {
    const [draft, setDraft] = useState(null); // null = not being changed
    const [busy, setBusy] = useState(false);
    const saved = entry.left == null ? "" : String(entry.left);
    const value = draft ?? saved;
    const changed = draft !== null && draft !== saved;
    const status = statusOf(product, entry);
    const label = { out: "Out of stock", low: `Only ${entry.left} left`, in: `${entry.left} left`, none: "Not counted" }[status];

    async function save(change) {
        setBusy(true);
        const ok = await onSave(product, change);
        setBusy(false);
        if (ok && "left" in change) setDraft(null);
    }
    const step = n => setDraft(String(Math.min(MAX_UNITS, Math.max(0, (Number(value) || 0) + n))));

    return (
        <li className={`stk-row is-${status}`}>
            <img src={product.image} alt="" loading="lazy" />
            <div className="stk-main">
                <div className="stk-top">
                    <b className="stk-name">{product.name}</b>
                    <span className={`stk-pill ${status}`}>{label}</span>
                </div>
                {waiting > 0 && <small className="stk-note">{waiting} wanted in unpaid orders</small>}
                {entry.off && entry.left > 0 && <small className="stk-note">You marked it out of stock. {entry.left} still counted.</small>}
                {product.soldOut && <small className="stk-note">Marked sold out in products.json, so it stays out of stock.</small>}
                <form className="stk-controls" onSubmit={e => { e.preventDefault(); if (changed && !busy) save({ left: value === "" ? null : Number(value) }); }}>
                    <div className="stk-stepper">
                        <button type="button" onClick={() => step(-1)} disabled={busy || !(Number(value) > 0)} aria-label={`One less ${product.name}`}><Minus size={15} /></button>
                        <input inputMode="numeric" value={value} placeholder="–" disabled={busy} aria-label={`Units of ${product.name} left`}
                            onChange={e => setDraft(e.target.value.replace(/\D/g, "").slice(0, 4))} onFocus={e => e.target.select()} />
                        <button type="button" onClick={() => step(1)} disabled={busy} aria-label={`One more ${product.name}`}><Plus size={15} /></button>
                    </div>
                    {changed ? (
                        <>
                            <button className="stk-save" disabled={busy}><Check size={14} /> {busy ? "Saving…" : "Save"}</button>
                            <button type="button" className="stk-btn" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
                        </>
                    ) : product.soldOut ? null : entry.off ? (
                        <button type="button" className="stk-btn" disabled={busy} onClick={() => save({ off: false })}><RotateCcw size={13} /> {entry.left === 0 ? "Remove mark" : "Back in stock"}</button>
                    ) : entry.left === 0 ? (
                        <small className="stk-note">Add units to sell it again</small>
                    ) : (
                        <button type="button" className="stk-btn" disabled={busy} onClick={() => save({ off: true })}><Ban size={13} /> Mark out of stock</button>
                    )}
                </form>
            </div>
        </li>
    );
}

export default function StockView({ stock = {}, orders = [], products, adminKey, matching, onChange }) {
    const [show, setShow] = useState("all");
    const entryOf = p => stock[String(p.id)] || { left: null, off: false };
    const count = k => products.filter(p => statusOf(p, entryOf(p)) === k).length;
    const low = count("low"), out = count("out"), none = count("none");
    const units = products.reduce((s, p) => s + (entryOf(p).left || 0), 0);
    const list = matching(products).filter(p => show === "all" || statusOf(p, entryOf(p)) === show);

    // Pieces in orders still waiting for payment: not taken off the count yet.
    const waiting = {};
    orders.filter(o => !o.paid && !o.done).forEach(o => (o.items || []).forEach(i => { waiting[i.id] = (waiting[i.id] || 0) + (Number(i.qty) || 0); }));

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
                <div className="adm-card"><p className="adm-label">RUNNING LOW</p><p className="adm-big">{low}</p><p className="adm-sub">{LOW_STOCK} or fewer left</p></div>
                <div className="adm-card"><p className="adm-label">OUT OF STOCK</p><p className="adm-big">{out}</p><p className="adm-sub">can't be ordered</p></div>
            </div>
            <div className="adm-seg ord-filter">
                {[["all", `All (${products.length})`], ["low", `Running low (${low})`], ["out", `Out of stock (${out})`], ["none", `Not counted (${none})`]].map(([k, label]) => (
                    <button key={k} type="button" className={show === k ? "on" : ""} onClick={() => setShow(k)}>{label}</button>
                ))}
            </div>
            <p className="adm-muted stk-hint">Customers see these numbers in the shop. When you confirm an order's payment, its pieces come off by themselves. Leave a box empty to stop counting that product.</p>
            {list.length === 0 ? <p className="admin-empty">Nothing here.</p> : (
                <ul className="stk-list">
                    {list.map(p => <StockRow key={p.id} product={p} entry={entryOf(p)} waiting={waiting[p.id] || 0} onSave={save} />)}
                </ul>
            )}
        </div>
    );
}
