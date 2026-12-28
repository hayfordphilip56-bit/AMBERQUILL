import React, { useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

// MONEY MADE on the dashboard: payments confirmed this week, this month and this year, with the
// periods before for comparison. Weeks come from the orders themselves (kept 6 months); months and
// years come from the shop's running totals (kept for good, see api/admin.js).

const money = n => `GH₵${Number(n || 0).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const monthKey = d => d.toISOString().slice(0, 7);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function weekStart(at) { // Monday 00:00
    const d = new Date(at); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
}

function periods(view, orders, sales) {
    const now = new Date();
    if (view === "week") {
        const paid = orders.filter(o => o.paid);
        const thisWeek = weekStart(now);
        return Array.from({ length: 8 }, (_, i) => {
            const from = new Date(thisWeek); from.setDate(from.getDate() - 7 * i);
            const to = new Date(from); to.setDate(to.getDate() + 7);
            const list = paid.filter(o => { const t = o.paidAt || o.at; return t >= from && t < to; });
            const label = i === 0 ? "This week" : i === 1 ? "Last week" : `Week of ${from.getDate()} ${MONTHS[from.getMonth()]}`;
            return { label, short: `${from.getDate()} ${MONTHS[from.getMonth()]}`, amount: list.reduce((s, o) => s + Number(o.total || 0), 0), count: list.length };
        });
    }
    if (view === "month") {
        return Array.from({ length: 12 }, (_, i) => {
            const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
            const s = sales[monthKey(d)] || { amount: 0, count: 0 };
            const label = i === 0 ? "This month" : i === 1 ? "Last month" : `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
            return { label, short: MONTHS[d.getUTCMonth()], amount: s.amount, count: s.count };
        });
    }
    const years = new Set([now.getFullYear(), ...Object.keys(sales).map(k => Number(k.slice(0, 4)))]);
    const first = Math.min(...years);
    return Array.from({ length: Math.max(2, now.getFullYear() - first + 1) }, (_, i) => {
        const y = now.getFullYear() - i;
        const rows = Object.entries(sales).filter(([k]) => k.startsWith(`${y}-`)).map(([, v]) => v);
        return { label: i === 0 ? "This year" : i === 1 ? "Last year" : String(y), short: String(y), amount: rows.reduce((s, v) => s + v.amount, 0), count: rows.reduce((s, v) => s + v.count, 0) };
    });
}

export function MoneyCard({ orders, sales }) {
    const [view, setView] = useState("week");
    const list = periods(view, orders, sales);
    const [now, before] = list;
    const change = before.amount > 0 && now.amount > 0 ? Math.round(((now.amount - before.amount) / before.amount) * 100) : null;
    const max = Math.max(...list.map(p => p.amount), 1);
    const waiting = orders.filter(o => !o.paid && !o.done);
    const word = { week: "week", month: "month", year: "year" }[view];

    return (
        <div className="adm-card money-card">
            <div className="money-top">
                <p className="adm-label">MONEY MADE</p>
                <div className="money-seg" role="tablist" aria-label="Period">
                    {[["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]].map(([k, label]) => (
                        <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{label}</button>
                    ))}
                </div>
            </div>
            <p className="money-big">{money(now.amount)}</p>
            <p className="money-sub">
                {now.label} so far · {now.count} paid order{now.count === 1 ? "" : "s"}
                {change !== null && (
                    <span className={`money-change ${change >= 0 ? "up" : "down"}`}>
                        {change >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {change >= 0 ? "+" : ""}{change}% vs last {word}
                    </span>
                )}
            </p>
            <ol className="money-bars" aria-label={`Money made per ${word}`}>
                {[...list].reverse().map(p => (
                    <li key={p.label} title={`${p.label}: ${money(p.amount)}`}>
                        <span className="money-bar-amt">{p.amount ? `${p.amount >= 1000 ? `${(p.amount / 1000).toFixed(1)}k` : Math.round(p.amount)}` : ""}</span>
                        <span className="money-bar"><i style={{ height: `${Math.max(p.amount / max * 100, p.amount ? 4 : 0)}%` }} className={p === now ? "now" : ""} /></span>
                        <small>{p.short}</small>
                    </li>
                ))}
            </ol>
            <ul className="money-list">
                {list.slice(0, view === "year" ? list.length : 4).map(p => (
                    <li key={p.label}><span>{p.label}</span><b>{money(p.amount)}</b><small>{p.count} order{p.count === 1 ? "" : "s"}</small></li>
                ))}
            </ul>
            <p className="adm-muted money-note">
                Counts payments you confirmed (items total, delivery fees not included).
                {waiting.length > 0 && <> Still waiting on {waiting.length} payment{waiting.length === 1 ? "" : "s"}: {money(waiting.reduce((s, o) => s + Number(o.total || 0), 0))}.</>}
            </p>
        </div>
    );
}
