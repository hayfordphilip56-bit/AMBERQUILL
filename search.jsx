import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Search, X, Clock, ChevronRight } from "lucide-react";
import { priceLabel } from "./productPage.jsx";
import { photo as pic } from "./images.js";
import { t, plural } from "./i18n.jsx";

const STORE = "amberquill-searches";
const MAX_RECENT = 6;

function loadRecent() {
    try {
        const list = JSON.parse(localStorage.getItem(STORE) || "[]");
        return Array.isArray(list) ? list.filter(s => typeof s === "string").slice(0, MAX_RECENT) : [];
    } catch {
        return [];
    }
}

const FR_CATEGORY = { Tops: "hauts haut t-shirt chemise", Hoodies: "sweats sweat capuche", Joggers: "joggings jogging pantalon" };

// Every word typed must appear somewhere in the name, brand, category or description.
export function matchesSearch(product, query) {
    // French words count too (e.g. "hauts", "femme"), whichever language is on.
    const gender = product.gender === "Unisex" ? "men women unisex homme femme" : `${product.gender} ${product.gender === "Men" ? "homme hommes" : "femme femmes"}`;
    const haystack = `${product.name} ${product.brand} ${product.category} ${t(product.category)} ${FR_CATEGORY[product.category] || ""} ${gender} ${product.description}`.toLowerCase();
    return query.toLowerCase().split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}

// Full-screen search page, opened by tapping the search bar or the search button.
export default function SearchPage({ products, categories, query, setQuery, onClose, onPick, onCategory, onSearched }) {
    const input = useRef(null);
    const [recent, setRecent] = useState(loadRecent);
    const q = query.trim();
    const results = q ? products.filter(p => matchesSearch(p, q)) : [];

    useEffect(() => {
        // Focus straight away so the keyboard comes up on phones.
        input.current?.focus({ preventScroll: true });
        document.body.style.overflow = "hidden";
        const onKey = e => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("keydown", onKey);
        };
    }, [onClose]);

    function remember(term) {
        const word = term.trim();
        if (!word) return;
        onSearched?.(word);
        const next = [word, ...recent.filter(r => r.toLowerCase() !== word.toLowerCase())].slice(0, MAX_RECENT);
        setRecent(next);
        try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* ignore */ }
    }

    function forget(term) {
        const next = term ? recent.filter(r => r !== term) : [];
        setRecent(next);
        try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* ignore */ }
    }

    function pick(product) {
        remember(q);
        onPick(product);
    }

    return (
        <div className="search-page" role="dialog" aria-modal="true" aria-label={t("Search")}>
            <form className="search-page-bar" role="search" onSubmit={e => { e.preventDefault(); remember(q); input.current?.blur(); }}>
                <button type="button" className="search-page-back" onClick={onClose} aria-label={t("Close search")}>
                    <ArrowLeft size={22} />
                </button>
                <div className="search-page-field">
                    <Search size={18} />
                    <input
                        ref={input}
                        type="search"
                        enterKeyHint="search"
                        placeholder={t("Search shirts, brands, categories...")}
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        aria-label={t("Search products")}
                        autoComplete="off"
                    />
                    {query && (
                        <button type="button" className="search-clear" onClick={() => { setQuery(""); input.current?.focus(); }} aria-label={t("Clear search")}>
                            <X size={16} />
                        </button>
                    )}
                </div>
            </form>

            <div className="search-page-body">
                {!q && (
                    <>
                        {recent.length > 0 && (
                            <section className="search-section">
                                <div className="search-section-head">
                                    <h3>{t("RECENT SEARCHES")}</h3>
                                    <button onClick={() => forget()}>{t("CLEAR")}</button>
                                </div>
                                <ul className="search-recent">
                                    {recent.map(term => (
                                        <li key={term}>
                                            <button className="search-recent-term" onClick={() => setQuery(term)}>
                                                <Clock size={15} /> {term}
                                            </button>
                                            <button className="search-recent-remove" onClick={() => forget(term)} aria-label={t("Remove {term}", { term })}>
                                                <X size={14} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        <section className="search-section">
                            <h3>{t("BROWSE")}</h3>
                            <div className="search-browse">
                                {categories.map(c => (
                                    <button key={c} onClick={() => onCategory(c)}>
                                        {t(c)} <ChevronRight size={16} />
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className="search-section">
                            <h3>{t("POPULAR")}</h3>
                            <div className="search-chips">
                                {[...new Set(products.filter(p => !/placeholder/.test(p.image)).map(p => p.name))].slice(0, 6).map(term => (
                                    <button key={term} onClick={() => setQuery(term)}>{term}</button>
                                ))}
                            </div>
                        </section>
                    </>
                )}

                {q && (
                    <section className="search-section">
                        <p className="search-count" aria-live="polite">
                            {plural(results.length, "{n} result", "{n} results")} {t("for")} “{q}”
                        </p>
                        {results.length > 0 ? (
                            <ul className="search-results-list">
                                {results.map(product => (
                                    <li key={product.id}>
                                        <button onClick={() => pick(product)}>
                                            <img {...pic(product.image, "thumb")} alt="" loading="lazy" />
                                            <span className="search-result-text">
                                                <b>{product.name}</b>
                                                <small>{t(product.category)}{product.soldOut ? ` · ${t("Out of stock")}` : ""}</small>
                                            </span>
                                            <span className={`search-result-price ${product.comingSoon ? "soon" : ""}`}>{priceLabel(product)}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="search-none">
                                <p>{t("Nothing matches “{q}”. Try another word, or browse:", { q })}</p>
                                <div className="search-browse">
                                    {categories.map(c => (
                                        <button key={c} onClick={() => onCategory(c)}>{t(c)} <ChevronRight size={16} /></button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>
                )}
            </div>
        </div>
    );
}
