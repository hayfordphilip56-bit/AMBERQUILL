import React, { useLayoutEffect, useRef, useState } from "react";
import { House, Shirt, Tag, Heart, ShoppingCart } from "lucide-react";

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

const icons = { All: House, Tops: Shirt, Joggers: JoggersIcon };
// "All" is the home page, so it's labelled Home on the bar.
const labels = { All: "Home" };

// Floating "liquid glass" bar at the bottom of the screen: categories, then Saved and Cart.
export default function CategoryIsland({ categories, active, onPick, savedCount = 0, bagCount = 0, onSaved, onBag }) {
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
        <nav className="category-island" aria-label="Shop categories">
            <div className="island-glass" ref={bar}>
                {pill && <span className="island-pill" style={{ transform: `translateX(${pill.left}px)`, width: pill.width }} />}
                {categories.map(cat => {
                    const Icon = icons[cat] || Tag;
                    return (
                        <button key={cat} data-cat={cat} className={active === cat ? "active" : ""}
                            aria-pressed={active === cat} onClick={() => onPick(cat)}>
                            <Icon size={22} />
                            <span>{labels[cat] || cat}</span>
                        </button>
                    );
                })}
                <span className="island-divider" aria-hidden="true" />
                <button className="island-action" onClick={onSaved} aria-label={`Saved items, ${savedCount}`}>
                    <span className="island-icon">
                        <Heart size={22} fill={savedCount ? "currentColor" : "none"} />
                        {savedCount > 0 && <b className="island-badge" key={savedCount}>{savedCount}</b>}
                    </span>
                    <span>Saved</span>
                </button>
                <button className="island-action" onClick={onBag} aria-label={`Cart, ${bagCount} items`}>
                    <span className="island-icon">
                        <ShoppingCart size={22} />
                        {bagCount > 0 && <b className="island-badge" key={bagCount}>{bagCount}</b>}
                    </span>
                    <span>Cart</span>
                </button>
            </div>
        </nav>
    );
}
