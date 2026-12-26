import React from "react";
import { SlidersHorizontal, X, Check } from "lucide-react";
import { t } from "./i18n.jsx";

// Price bands in Ghana cedis. A product with no price yet ("Price coming soon") never matches a band.
export const PRICE_BANDS = [
    { id: "u100", label: () => t("Under GH₵100"), test: p => p < 100 },
    { id: "100-200", label: () => "GH₵100–200", test: p => p >= 100 && p <= 200 },
    { id: "200-400", label: () => "GH₵200–400", test: p => p > 200 && p <= 400 },
    { id: "400+", label: () => t("Over GH₵400"), test: p => p > 400 }
];

// Swatch colours for common colour names. Anything else shows as a neutral dot with its name.
const SWATCH = {
    black: "#1b1b18", white: "#ffffff", "off-white": "#f6f1e6", cream: "#f5ecd6", beige: "#e3d3b5", sand: "#d8c7a4",
    brown: "#6b4a32", cocoa: "#5e3f2a", grey: "#8a8a85", gray: "#8a8a85", charcoal: "#3d3c39", navy: "#23324a",
    blue: "#3466a8", green: "#2f7a3e", olive: "#5d6b4e", red: "#b33a2b", maroon: "#7a1f2b", pink: "#e6a1b4",
    purple: "#6c4a8a", yellow: "#e8c547", orange: "#d0612e", gold: "#c8a764"
};
export const swatchFor = name => SWATCH[String(name).toLowerCase().trim()] || "#c9bfa9";

export const emptyFilters = { sizes: [], colors: [], price: "" };

export function matchesFilters(product, f) {
    if (f.sizes.length && !f.sizes.some(s => product.sizes.includes(s) && !product.soldOutSizes.includes(s))) return false;
    if (f.colors.length && !f.colors.some(c => product.colors.some(pc => pc.toLowerCase() === c.toLowerCase()))) return false;
    if (f.price) {
        const band = PRICE_BANDS.find(b => b.id === f.price);
        if (!band || product.comingSoon || !band.test(product.price)) return false;
    }
    return true;
}

export const activeCount = f => f.sizes.length + f.colors.length + (f.price ? 1 : 0);

const toggle = (list, value) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

export function FilterButton({ open, count, onClick }) {
    return (
        <button className={`filter-button ${open ? "open" : ""}`} onClick={onClick} aria-expanded={open} aria-controls="filter-panel">
            <SlidersHorizontal size={17} />
            <span>{t("FILTER")}</span>
            {count > 0 && <b>{count}</b>}
        </button>
    );
}

// The panel of size, colour and price choices.
export function FilterPanel({ filters, setFilters, allSizes, allColors, anyPrices, resultCount, onClose }) {
    const count = activeCount(filters);
    return (
        <div id="filter-panel" className="filter-panel" role="region" aria-label={t("Filters")}>
            <div className="filter-group">
                <p className="filter-label">{t("SIZE")}</p>
                <div className="filter-chips">
                    {allSizes.map(s => (
                        <button key={s} className={`chip ${filters.sizes.includes(s) ? "on" : ""}`} aria-pressed={filters.sizes.includes(s)}
                            onClick={() => setFilters(f => ({ ...f, sizes: toggle(f.sizes, s) }))}>{s}</button>
                    ))}
                </div>
            </div>

            <div className="filter-group">
                <p className="filter-label">{t("COLOUR")}</p>
                {allColors.length ? (
                    <div className="filter-chips">
                        {allColors.map(c => (
                            <button key={c} className={`chip colour ${filters.colors.includes(c) ? "on" : ""}`} aria-pressed={filters.colors.includes(c)}
                                onClick={() => setFilters(f => ({ ...f, colors: toggle(f.colors, c) }))}>
                                <span className="chip-dot" style={{ background: swatchFor(c) }}>{filters.colors.includes(c) && <Check size={10} strokeWidth={3} />}</span>{c}
                            </button>
                        ))}
                    </div>
                ) : (
                    <p className="filter-note">{t("Colours will show here once they're added to the products.")}</p>
                )}
            </div>

            <div className="filter-group">
                <p className="filter-label">{t("PRICE")}</p>
                <div className="filter-chips">
                    {PRICE_BANDS.map(b => (
                        <button key={b.id} className={`chip ${filters.price === b.id ? "on" : ""}`} aria-pressed={filters.price === b.id}
                            onClick={() => setFilters(f => ({ ...f, price: f.price === b.id ? "" : b.id }))}>{b.label()}</button>
                    ))}
                </div>
                {!anyPrices && <p className="filter-note">{t("Prices are coming soon, so price filters will start working once they're added.")}</p>}
            </div>

            <div className="filter-foot">
                <button className="text-button" onClick={() => setFilters(emptyFilters)} disabled={!count}>{t("CLEAR ALL")}</button>
                <button className="checkout filter-done" onClick={onClose}>
                    {t(resultCount === 1 ? "SHOW {n} PIECE" : "SHOW {n} PIECES", { n: resultCount })}
                </button>
            </div>
        </div>
    );
}

// Small removable tags for the filters that are on, shown above the products.
export function ActiveFilters({ filters, setFilters }) {
    const band = PRICE_BANDS.find(b => b.id === filters.price);
    if (!activeCount(filters)) return null;
    return (
        <div className="active-filters" aria-label={t("Filters on")}>
            {filters.sizes.map(s => (
                <button key={`s-${s}`} onClick={() => setFilters(f => ({ ...f, sizes: f.sizes.filter(x => x !== s) }))} aria-label={t("Remove size {s}", { s })}>{t("Size {s}", { s })} <X size={12} /></button>
            ))}
            {filters.colors.map(c => (
                <button key={`c-${c}`} onClick={() => setFilters(f => ({ ...f, colors: f.colors.filter(x => x !== c) }))} aria-label={t("Remove colour {c}", { c })}>
                    <span className="chip-dot" style={{ background: swatchFor(c) }} />{c} <X size={12} />
                </button>
            ))}
            {band && <button onClick={() => setFilters(f => ({ ...f, price: "" }))} aria-label={t("Remove price filter")}>{band.label()} <X size={12} /></button>}
        </div>
    );
}
