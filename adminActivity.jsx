import React, { useMemo, useState } from "react";
import {
    Users, Eye, ShoppingCart, CreditCard, PackageCheck, Search, Heart, Share2, LayoutGrid, UserPlus, Star, MessageSquare, Smartphone, MapPin
} from "lucide-react";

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

export default function ActivityView({ data }) {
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
    const sum = key => inPeriod.reduce((s, d) => s + (d[key] || 0), 0);
    const totals = {
        visitors: sum("visitors"), visits: sum("visit"), views: sum("view"), adds: sum("add"),
        checkouts: sum("checkout"), orders: sum("order"), sales: sum("sales"), searches: sum("search"), saves: sum("save")
    };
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

    const chart = [...daily].reverse(); // oldest → newest
    const chartMax = Math.max(1, ...chart.map(d => d.visitors || 0));

    const tiles = [
        [Users, totals.visitors, "Visitors", `${totals.visits} visits`],
        [Eye, totals.views, "Product views", ""],
        [ShoppingCart, totals.adds, "Added to cart", ""],
        [CreditCard, totals.checkouts, "Checkouts started", ""],
        [PackageCheck, totals.orders, "Orders placed", totals.visitors ? `${ordered}% of visitors` : ""],
        [null, money(totals.sales), "Order value", "before delivery"],
        [Search, totals.searches, "Searches", ""],
        [Heart, totals.saves, "Saved items", ""]
    ];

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
                {tiles.map(([Icon, value, label, note]) => (
                    <div className="act-tile" key={label}>
                        <span className="act-tile-label">{Icon && <Icon size={14} />}{label}</span>
                        <b>{value}</b>
                        {note && <small>{note}</small>}
                    </div>
                ))}
            </div>

            <div className="act-chart" aria-label="Visitors per day, last 30 days">
                <h3>VISITORS PER DAY · LAST 30 DAYS</h3>
                <div className="act-bars">
                    {chart.map(d => (
                        <div key={d.day} className="act-bar" title={`${new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}: ${d.visitors || 0} visitors, ${d.order || 0} orders`}>
                            <i style={{ height: `${((d.visitors || 0) / chartMax) * 100}%` }} />
                            {d.order > 0 && <em />}
                        </div>
                    ))}
                </div>
                <div className="act-chart-axis"><span>30 days ago</span><span>Today</span></div>
                <p className="act-muted act-legend"><i className="dot-visitors" /> visitors <i className="dot-orders" /> a day with orders</p>
            </div>

            <div className="act-tops">
                <TopList title="MOST VIEWED" rows={top(periodEvents.filter(e => e.type === "view"), e => e.productName)} empty="No product views yet." />
                <TopList title="MOST ADDED TO CART" rows={top(periodEvents.filter(e => e.type === "add"), e => e.productName)} empty="Nothing added to a cart yet." />
                <TopList title="TOP SEARCHES" rows={top(periodEvents.filter(e => e.type === "search"), e => e.term)} empty="No searches yet." />
                <TopList title="WHERE VISITORS ARE" rows={top(periodEvents.filter(e => e.type === "visit"), e => e.place || "Unknown")} empty="No visits yet." />
                <TopList title="DEVICES" rows={top(periodEvents.filter(e => e.type === "visit"), e => e.device)} empty="No visits yet." />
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
                                            {e.device && <> · <Smartphone size={11} /> {e.device}</>}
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
