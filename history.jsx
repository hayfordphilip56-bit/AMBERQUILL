import React, { useState } from "react";
import { X, Clock, Search, LayoutGrid, Heart } from "lucide-react";
import { priceLabel } from "./productPage.jsx";
import { photo as pic } from "./images.js";
import { t, locale } from "./i18n.jsx";

// Browsing history: products opened, searches made and pages visited, newest first.
// Kept only on this device (never sent anywhere), for 30 days, up to 100 entries.
const STORE = "amberquill-history";
const MAX = 100;
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

export function loadHistory() {
    try {
        const list = JSON.parse(localStorage.getItem(STORE) || "[]");
        const cutoff = Date.now() - KEEP_MS;
        return Array.isArray(list) ? list.filter(e => e && e.type && e.at > cutoff).slice(0, MAX) : [];
    } catch {
        return [];
    }
}

export function saveHistory(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* storage unavailable */ }
}

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const keyOf = e => `${e.type}:${e.type === "product" ? e.id : e.type === "search" ? String(e.term).toLowerCase() : e.page}`;

// Adds an entry to the top. The same thing viewed again on the same day moves up instead of repeating.
export function addToHistory(list, entry) {
    const item = { ...entry, at: Date.now() };
    const k = keyOf(item);
    return [item, ...list.filter(e => !(keyOf(e) === k && sameDay(e.at, item.at)))].slice(0, MAX);
}

function dayLabel(at) {
    const d = new Date(at);
    const today = new Date();
    const yesterday = new Date(Date.now() - 864e5);
    if (d.toDateString() === today.toDateString()) return t("TODAY");
    if (d.toDateString() === yesterday.toDateString()) return t("YESTERDAY");
    return d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
}

const timeOf = at => new Date(at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });

const FILTERS = [["all", "All"], ["product", "Products"], ["search", "Searches"], ["page", "Pages"]];

export default function HistoryPanel({ history, setHistory, products, wishlist, onClose, onProduct, onSearch, onPage, onBrowse, onClearAll }) {
    const [filter, setFilter] = useState("all");

    // Leave out products that no longer exist in the shop.
    const entries = history
        .map(e => (e.type === "product" ? { ...e, product: products.find(p => p.id === e.id) } : e))
        .filter(e => e.type !== "product" || e.product)
        .filter(e => filter === "all" || e.type === filter);

    const groups = [];
    for (const e of entries) {
        const label = dayLabel(e.at);
        if (!groups.length || groups[groups.length - 1].label !== label) groups.push({ label, items: [] });
        groups[groups.length - 1].items.push(e);
    }

    const remove = e => setHistory(list => list.filter(x => !(x.at === e.at && keyOf(x) === keyOf(e))));

    function clearAll() {
        if (confirm(t("Clear your browsing history on this device?"))) { setHistory([]); onClearAll?.(); }
    }

    return (
        <div className="overlay" onClick={ev => ev.target === ev.currentTarget && onClose()}>
            <div className="cart-panel history-panel" role="dialog" aria-labelledby="history-title">
                <div className="cart-heading">
                    <h2 id="history-title">{t("HISTORY")}</h2>
                    <button onClick={onClose} aria-label={t("Close")}><X /></button>
                </div>

                {history.length > 0 && (
                    <div className="history-filters" role="tablist" aria-label={t("Show")}>
                        {FILTERS.map(([value, label]) => (
                            <button key={value} role="tab" aria-selected={filter === value} className={filter === value ? "on" : ""} onClick={() => setFilter(value)}>
                                {t(label)}
                            </button>
                        ))}
                    </div>
                )}

                {entries.length === 0 ? (
                    <div className="saved-empty">
                        <Clock size={36} strokeWidth={1.3} />
                        <p>{history.length ? t("Nothing here yet.") : t("No history yet.")}</p>
                        <p>{t("Pieces you open, things you search for and pages you visit will show up here, so you can find them again.")}</p>
                        {!history.length && <button className="checkout" onClick={onBrowse}>{t("BROWSE THE COLLECTION")}</button>}
                    </div>
                ) : (
                    <>
                        {groups.map(group => (
                            <section className="history-day" key={group.label}>
                                <h3>{group.label}</h3>
                                <ul>
                                    {group.items.map(e => (
                                        <li key={`${keyOf(e)}-${e.at}`} className="history-item">
                                            <button className="history-open" onClick={() => (e.type === "product" ? onProduct(e.product) : e.type === "search" ? onSearch(e.term) : onPage(e.page))}>
                                                {e.type === "product" ? (
                                                    <span className="history-thumb">
                                                        <img {...pic(e.product.image, "thumb")} alt="" loading="lazy" />
                                                        {wishlist.includes(e.product.id) && <Heart size={12} fill="currentColor" className="recent-heart" />}
                                                    </span>
                                                ) : (
                                                    <span className="history-icon">{e.type === "search" ? <Search size={17} /> : <LayoutGrid size={17} />}</span>
                                                )}
                                                <span className="history-text">
                                                    <b>{e.type === "product" ? e.product.name : e.type === "search" ? `“${e.term}”` : t(e.page)}</b>
                                                    <small>
                                                        {e.type === "product" ? (e.product.soldOut ? t("Out of stock") : priceLabel(e.product)) : e.type === "search" ? t("Search") : t("Page")}
                                                        {" · "}{timeOf(e.at)}
                                                    </small>
                                                </span>
                                            </button>
                                            <button className="history-remove" onClick={() => remove(e)} aria-label={t("Remove from history")}><X size={15} /></button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                        <button className="text-button recent-clear" onClick={clearAll}>{t("CLEAR HISTORY")}</button>
                    </>
                )}
            </div>
        </div>
    );
}
