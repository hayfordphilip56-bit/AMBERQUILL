import React, { useMemo, useState } from "react";
import {
    Users, Eye, ShoppingCart, CreditCard, PackageCheck, Search, Heart, Share2, LayoutGrid, UserPlus, Star, MessageSquare, Smartphone, MapPin
} from "lucide-react";
import { CountUp, Delta, Sparkline, TrendChart, Funnel } from "./adminViews.jsx";
import productList from "./products.json";
import { photo } from "./images.js";

const PHOTO = Object.fromEntries(productList.map(p => [p.name, p.image]));

const money = n => `GH₵${Number(n || 0).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PERIODS = [["1", "Today"], ["7", "7 days"], ["30", "30 days"]];

// What each kind of activity looks like in the feed.
const KINDS = {
    visit: { icon: Users, label: "Visits", text: e => `Someone opened the shop${e.page && e.page !== "home" ? ` (on ${e.page})` : ""}` },
    view: { icon: Eye, label: "Product views", text: e => <>Viewed <b>{e.productName || `product ${e.product}`}</b></> },
    category: { icon: LayoutGrid, label: "Categories", text: e => <>Browsed <b>{e.page}</b></> },
    add: { icon: ShoppingCart, label: "Added to cart", text: e => <>Added <b>{e.productName || `product ${e.product}`}</b>{e.size ? ` (size ${e.size})` : ""} to the cart</> },
    save: { icon: Heart, label: "Saves", text: e => <>Saved <b>{e.productName || `product ${e.product}`}</b> for later</> },
    search: { icon: Search, label: "Searches", text: e => <>Searched for <b>“{e.term}”</b></> },
    checkout: { icon: CreditCard, label: "Checkouts", text: e => <>Started checkout · {e.items} {e.items === 1 ? "item" : "items"} · {money(e.total)}</> },
    order: { icon: PackageCheck, label: "Orders", text: e => <>Placed order <b>{e.code}</b> · {e.items} {e.items === 1 ? "item" : "items"} · {money(e.total)}</> },
    share: { icon: Share2, label: "Shares", text: () => "Shared the shop" },
    signup: { icon: UserPlus, label: "Sign-ups", text: e => <><b>{e.name || "Someone"}</b> created an account with {e.provider}</> },
    review: { icon: Star, label: "Reviews", text: e => <><b>{e.name}</b> reviewed <b>{e.productName}</b> · {e.rating}★</> },
    feedback: { icon: MessageSquare, label: "Feedback", text: e => <>{e.name || "Someone"} sent feedback{e.rating ? ` · ${e.rating}★` : ""}</> }
};
const FILTERS = [
    ["all", "All"], ["order", "Orders"], ["checkout", "Checkouts"], ["add", "Cart"], ["view", "Views"],
    ["search", "Searches"], ["visit", "Visits"], ["signup", "Sign-ups"], ["review", "Reviews"], ["feedback", "Feedback"], ["save", "Saves"]
];

function ago(at) {
    const s = Math.round((Date.now() - at) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function top(list, keyOf, n = 5) {
    const counts = new Map();
    for (const item of list) {
        const k = keyOf(item);
        if (k) counts.set(k, (counts.get(k) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function TopList({ title, rows, empty }) {
    const max = rows[0]?.[1] || 1;
    return (
        <div className="act-top">
            <h3>{title}</h3>
            {rows.length === 0 ? <p className="act-muted">{empty}</p> : (
                <ol>
                    {rows.map(([name, count]) => (
                        <li key={name}>
                            <span className="act-top-name">{name}</span>
                            <span className="act-top-bar"><i style={{ width: `${(count / max) * 100}%` }} /></span>
                            <b>{count}</b>
                        </li>
                    ))}
                </ol>
            )}
        </div>
    );
}

export default function ActivityView({ data, onPhones }) {
    const [period, setPeriod] = useState("7");
    const [filter, setFilter] = useState("all");
    const [shown, setShown] = useState(40);

    const days = Number(period);
    const from = useMemo(() => {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        return days === 1 ? start.getTime() : Date.now() - days * 864e5;
    }, [days]);

    // Daily counts (kept on the server for a long time) for the totals.
    const daily = data.daily || [];
    const inPeriod = daily.slice(0, days);
    const before = daily.slice(days, days * 2);
    const sumOf = rows => key => rows.reduce((s, d) => s + (d[key] || 0), 0);
    const pack = sum => ({
        visitors: sum("visitors"), visits: sum("visit"), views: sum("view"), adds: sum("add"),
        checkouts: sum("checkout"), orders: sum("order"), sales: sum("sales"), searches: sum("search"), saves: sum("save")
    });
    const totals = pack(sumOf(inPeriod));
    const prev = before.length === days ? pack(sumOf(before)) : null;
    // Each tile's last 14 days, oldest first, for its little line.
    const spark = key => daily.slice(0, 14).map(d => d[key] || 0).reverse();
    const ordered = totals.visitors ? Math.round((totals.orders / totals.visitors) * 1000) / 10 : 0;

    // Every event, the shop's own records included, newest first.
    const feed = useMemo(() => [
        ...(data.activity || []),
        ...(data.users || []).map(u => ({ ...u, type: "signup" })),
        ...(data.reviews || []).map(r => ({ ...r, type: "review" })),
        ...(data.feedback || []).map(f => ({ ...f, type: "feedback" }))
    ].sort((a, b) => b.at - a.at), [data]);

    const recent = feed.filter(e => e.at >= from);
    const events = data.activity || [];
    const periodEvents = events.filter(e => e.at >= from);
    const filtered = filter === "all" ? feed : feed.filter(e => e.type === filter);

    // [icon, key in totals, daily key, label, note, format]
    const tiles = [
        [Users, "visitors", "visitors", "Visitors", `${totals.visits} visits`],
        [Eye, "views", "view", "Product views", ""],
        [ShoppingCart, "adds", "add", "Added to cart", ""],
        [CreditCard, "checkouts", "checkout", "Checkouts started", ""],
        [PackageCheck, "orders", "order", "Orders placed", totals.visitors ? `${ordered}% of visitors` : ""],
        [null, "sales", "sales", "Order value", "before delivery", money],
        [Search, "searches", "search", "Searches", ""],
        [Heart, "saves", "save", "Saved items", ""]
    ];
    const chartMetrics = [
        ["visitors", "Visitors", n => n.toLocaleString("en-GB")],
        ["view", "Views", n => n.toLocaleString("en-GB")],
        ["order", "Orders", n => n.toLocaleString("en-GB")],
        ["sales", "Sales", money]
    ];
    const topViewed = top(periodEvents.filter(e => e.type === "view"), e => e.productName, 6);

    return (
        <div className="act">
            <div className="act-head">
                <h2>Shop activity</h2>
                <div className="act-periods" role="group" aria-label="Period">
                    {PERIODS.map(([v, label]) => (
                        <button key={v} className={period === v ? "on" : ""} aria-pressed={period === v} onClick={() => setPeriod(v)}>{label}</button>
                    ))}
                </div>
            </div>

            <div className="act-tiles">
                {tiles.map(([Icon, key, dayKey, label, note, format]) => (
                    <div className="act-tile" key={label}>
                        <span className="act-tile-label">{Icon && <Icon size={14} />}{label}</span>
                        <b><CountUp value={totals[key]} format={format} /></b>
                        <span className="act-tile-foot">
                            {prev ? <Delta now={totals[key]} before={prev[key]} /> : <span />}
                            {note && <small>{note}</small>}
                        </span>
                        <Sparkline values={spark(dayKey)} />
                    </div>
                ))}
            </div>
            {prev && <p className="act-muted act-compare">▲▼ compared with the {days === 1 ? "day" : `${days} days`} before</p>}

            <div className="adm-split">
                <TrendChart daily={daily.slice(0, 30)} metrics={chartMetrics} />
                <Funnel steps={[["Visitors", totals.visitors], ["Product views", totals.views], ["Added to cart", totals.adds], ["Started checkout", totals.checkouts], ["Ordered", totals.orders]]} />
            </div>

            {topViewed.length > 0 && (
                <section className="adm-showcase">
                    <p className="adm-label">MOST WANTED · {PERIODS.find(p => p[0] === period)[1].toUpperCase()}</p>
                    <div className="adm-products">
                        {topViewed.map(([name, count], i) => (
                            <a key={name} className="adm-product" href={productList.find(p => p.name === name) ? `#product-${productList.find(p => p.name === name).id}` : undefined}>
                                <span className="adm-rank">{String(i + 1).padStart(2, "0")}</span>
                                {PHOTO[name] ? <img {...photo(PHOTO[name], "thumb")} alt="" loading="lazy" /> : <span className="adm-noimg" />}
                                <span className="adm-product-name">{name}</span>
                                <small>{count} {count === 1 ? "view" : "views"}</small>
                            </a>
                        ))}
                    </div>
                </section>
            )}

            <div className="act-tops">
                <TopList title="MOST VIEWED" rows={top(periodEvents.filter(e => e.type === "view"), e => e.productName)} empty="No product views yet." />
                <TopList title="MOST ADDED TO CART" rows={top(periodEvents.filter(e => e.type === "add"), e => e.productName)} empty="Nothing added to a cart yet." />
                <TopList title="TOP SEARCHES" rows={top(periodEvents.filter(e => e.type === "search"), e => e.term)} empty="No searches yet." />
                <TopList title="WHERE VISITORS ARE" rows={top(periodEvents.filter(e => e.type === "visit"), e => e.place || "Unknown")} empty="No visits yet." />
                <div className="act-top-link" onClick={onPhones} role="button" tabIndex={0} onKeyDown={e => e.key === "Enter" && onPhones?.()}>
                    <TopList title="PHONES →" rows={top(periodEvents.filter(e => e.type === "visit"), e => e.brand || e.device)} empty="No visits yet." />
                </div>
                <TopList title="CATEGORIES BROWSED" rows={top(periodEvents.filter(e => e.type === "category"), e => e.page)} empty="No category visits yet." />
            </div>

            <div className="act-feed">
                <div className="act-feed-head">
                    <h3>LIVE FEED <span>{recent.length} in this period</span></h3>
                </div>
                <div className="act-filters" role="group" aria-label="Show">
                    {FILTERS.map(([v, label]) => (
                        <button key={v} className={filter === v ? "on" : ""} aria-pressed={filter === v} onClick={() => { setFilter(v); setShown(40); }}>{label}</button>
                    ))}
                </div>
                {filtered.length === 0 ? (
                    <p className="act-muted act-empty">Nothing here yet. Activity appears as soon as people use the shop.</p>
                ) : (
                    <ul>
                        {filtered.slice(0, shown).map((e, i) => {
                            const kind = KINDS[e.type] || KINDS.visit;
                            const Icon = kind.icon;
                            return (
                                <li key={`${e.at}-${i}`} className={`act-${e.type}`}>
                                    <span className="act-icon"><Icon size={15} /></span>
                                    <div>
                                        <p>{kind.text(e)}</p>
                                        <small>
                                            {ago(e.at)}
                                            {(e.brand || e.device) && <> · <Smartphone size={11} /> {e.brand || e.device}{e.model ? ` ${e.model}` : ""}</>}
                                            {e.place && <> · <MapPin size={11} /> {e.place}</>}
                                            {e.visitor && <> · visitor {e.visitor.slice(0, 4).toUpperCase()}</>}
                                        </small>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {filtered.length > shown && <button className="text-button act-more" onClick={() => setShown(n => n + 60)}>SHOW MORE ({filtered.length - shown} left)</button>}
            </div>
        </div>
    );
}
