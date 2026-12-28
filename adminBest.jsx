import React, { useState } from "react";
import { Trophy } from "lucide-react";

// BEST SELLERS on the dashboard: which products sell the most, by pieces sold in paid orders.
// "Last 30 days" comes from the orders themselves; "All time" from the shop's running count
// (kept for good, see api/admin.js), so it survives orders being removed after 6 months.

const money = n => `GH₵${Number(n || 0).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function fromOrders(orders, since) {
    const out = {};
    orders.filter(o => o.paid && (o.paidAt || o.at) >= since).forEach(o => (o.items || []).forEach(i => {
        const row = out[i.id] = out[i.id] || { units: 0, amount: 0 };
        row.units += Number(i.qty) || 0;
        row.amount += (Number(i.price) || 0) * (Number(i.qty) || 0);
    }));
    return out;
}

// The size people buy most of this product (from the orders the dashboard still has).
function topSize(orders, id) {
    const sizes = {};
    orders.filter(o => o.paid).forEach(o => (o.items || []).forEach(i => { if (i.id === id && i.size) sizes[i.size] = (sizes[i.size] || 0) + (Number(i.qty) || 0); }));
    const best = Object.entries(sizes).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : "";
}

export function BestSellers({ orders, sold, products }) {
    const [view, setView] = useState("month");
    const counts = view === "month" ? fromOrders(orders, Date.now() - 30 * 864e5) : sold;
    const byId = Object.fromEntries(products.map(p => [String(p.id), p]));
    const ranked = Object.entries(counts)
        .filter(([, c]) => c.units > 0)
        .map(([id, c]) => {
            const p = byId[id];
            const fromOrder = !p && orders.flatMap(o => o.items || []).find(i => String(i.id) === id);
            return { id: Number(id), name: p?.name || fromOrder?.name || `Product ${id}`, image: p?.image || "", ...c };
        })
        .sort((a, b) => b.units - a.units || b.amount - a.amount);
    const [top, ...rest] = ranked;
    const max = top?.units || 1;
    const unsold = products.filter(p => !counts[String(p.id)]?.units).length;
    const size = top ? topSize(orders, top.id) : "";

    return (
        <div className="adm-card best-card">
            <div className="money-top">
                <p className="adm-label">BEST SELLERS</p>
                <div className="money-seg" role="tablist" aria-label="Period">
                    {[["month", "Last 30 days"], ["all", "All time"]].map(([k, label]) => (
                        <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{label}</button>
                    ))}
                </div>
            </div>
            {!top ? (
                <p className="adm-muted best-empty">Nothing sold yet {view === "month" ? "in the last 30 days" : ""}. Products appear here once you confirm an order's payment.</p>
            ) : (
                <>
                    <div className="best-top">
                        <div className="best-img">{top.image ? <img src={top.image} alt="" loading="lazy" /> : null}<span className="best-badge"><Trophy size={13} /> #1</span></div>
                        <div className="best-top-text">
                            <p className="best-top-name">{top.name}</p>
                            <p className="best-top-units"><b>{top.units}</b> sold</p>
                            <p className="adm-muted">{money(top.amount)} made{size ? ` · most wanted size ${size}` : ""}</p>
                        </div>
                    </div>
                    {rest.length > 0 && (
                        <ol className="best-list" start={2}>
                            {rest.slice(0, 5).map((p, n) => (
                                <li key={p.id}>
                                    <span className="best-rank">{n + 2}</span>
                                    {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="best-thumb" />}
                                    <span className="best-row">
                                        <span className="best-row-top"><span className="best-name">{p.name}</span><b>{p.units} sold</b></span>
                                        <span className="best-bar"><i style={{ width: `${Math.max(p.units / max * 100, 4)}%` }} /></span>
                                        <small>{money(p.amount)}</small>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                    <p className="adm-muted money-note">Pieces sold in orders you confirmed as paid.{unsold > 0 ? ` ${unsold} product${unsold === 1 ? "" : "s"} not sold ${view === "month" ? "in the last 30 days" : "yet"}.` : ""}</p>
                </>
            )}
        </div>
    );
}
