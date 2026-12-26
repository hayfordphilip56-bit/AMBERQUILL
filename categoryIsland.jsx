import React, { useLayoutEffect, useRef, useState } from "react";
import { House, Shirt, Tag, Heart } from "lucide-react";
import { Avatar } from "./accountPage.jsx";
import { t } from "./i18n.jsx";

// Simple trousers icon in the same line style as the others (the icon set has no joggers).
function JoggersIcon({ size = 22 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 3h10l1.5 18h-4.2L12 10.5 9.7 21H5.5L7 3z" />
            <path d="M7 6.5h10" />
            <path d="M5.8 18.5h3.6M14.6 18.5h3.6" />
        </svg>
    );
}

// Hoodie icon in the same line style: hood, drawstrings and front pocket.
function HoodieIcon({ size = 22 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 4.5C9 3 10.3 2 12 2s3 1 3 2.5" />
            <path d="M9 4.5 5.5 6 3 13l2.5 1L7 10v11h10V10l1.5 4 2.5-1-2.5-7L15 4.5c0 2-1.3 3.5-3 3.5S9 6.5 9 4.5z" />
            <path d="M11 8v3M13 8v3" />
            <path d="M9.5 17.5 10.3 15h3.4l.8 2.5z" />
        </svg>
    );
}

const icons = { All: House, Tops: Shirt, Hoodies: HoodieIcon, Joggers: JoggersIcon };
// "All" is the home page, so it's labelled Home on the bar.
const labels = { All: "Home" };

// Floating "liquid glass" bar at the bottom of the screen: categories, then Saved and Account (the cart is in the header).
export default function CategoryIsland({ categories, active, onPick, savedCount = 0, account, accountActive, onSaved, onAccount }) {
    const bar = useRef(null);
    const [pill, setPill] = useState(null);

    // Slide the glass highlight under the chosen category.
    useLayoutEffect(() => {
        const place = () => {
            const btn = bar.current?.querySelector(`[data-cat="${CSS.escape(active)}"]`);
            if (btn) setPill({ left: btn.offsetLeft, width: btn.offsetWidth });
        };
        place();
        window.addEventListener("resize", place);
        document.fonts?.ready.then(place);
        return () => window.removeEventListener("resize", place);
    }, [active, categories.length]);

    return (
        <nav className="category-island" aria-label={t("Shop categories")}>
            <div className="island-glass" ref={bar}>
                {pill && <span className="island-pill" style={{ transform: `translateX(${pill.left}px)`, width: pill.width }} />}
                {categories.map(cat => {
                    const Icon = icons[cat] || Tag;
                    return (
                        <button key={cat} data-cat={cat} className={active === cat ? "active" : ""}
                            aria-pressed={active === cat} onClick={() => onPick(cat)}>
                            <Icon size={22} />
                            <span>{t(labels[cat] || cat)}</span>
                        </button>
                    );
                })}
                <span className="island-divider" aria-hidden="true" />
                <button className="island-action" onClick={onSaved} aria-label={t("Saved items, {n}", { n: savedCount })}>
                    <span className="island-icon">
                        <Heart size={22} fill={savedCount ? "currentColor" : "none"} />
                        {savedCount > 0 && <b className="island-badge" key={savedCount}>{savedCount}</b>}
                    </span>
                    <span>{t("Saved")}</span>
                </button>
                <button className={`island-action island-account ${accountActive ? "active" : ""}`} onClick={onAccount}
                    aria-label={account?.user ? t("My account, {name}", { name: account.user.name || t("signed in") }) : t("Account: sign in or create an account")}>
                    <span className="island-icon island-avatar">
                        <Avatar user={account?.user} size={22} />
                    </span>
                    <span>{t("Account")}</span>
                </button>
            </div>
        </nav>
    );
}
