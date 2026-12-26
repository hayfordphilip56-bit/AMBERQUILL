import React, { useEffect, useState } from "react";
import { Star, X } from "lucide-react";
import { Stars } from "./reviews.jsx";
import { t, plural } from "./i18n.jsx";

const ASKED = "amberquill-rate-asked";
const RATED = "amberquill-rated";

// The app's overall star rating, shown in the footer, with a "Rate the app" button.
export function AppRatingBadge({ onRate }) {
    const [rating, setRating] = useState(null);

    useEffect(() => {
        fetch("/api/feedback")
            .then(r => (r.ok ? r.json() : null))
            .then(d => d && setRating(d))
            .catch(() => {});
    }, []);

    return (
        <div className="app-rating">
            {rating && rating.count > 0 ? (
                <p><Stars value={rating.average} size={15} /> <b>{rating.average.toFixed(1)}</b> · {plural(rating.count, "rated by {n} shopper", "rated by {n} shoppers")}</p>
            ) : (
                <p>{t("Enjoying the AMBERQUILL app? Be one of the first to rate it.")}</p>
            )}
            <button className="app-rating-btn" onClick={() => onRate(0)}>{t("RATE THE APP")}</button>
        </div>
    );
}

// A small one-time card: "Enjoying AMBERQUILL? Rate the app", shown after someone has looked at a few pieces.
export function RatePrompt({ ready, onRate }) {
    const [show, setShow] = useState(false);

    useEffect(() => {
        if (!ready) return;
        let skip = true;
        // One invite card per visit (this or the notifications one), so customers aren't asked twice.
        try { skip = Boolean(localStorage.getItem(ASKED) || localStorage.getItem(RATED) || sessionStorage.getItem("amberquill-prompted") === "1"); } catch { /* ignore */ }
        if (skip) return;
        const timer = setTimeout(() => {
            try { if (sessionStorage.getItem("amberquill-prompted") === "1") return; sessionStorage.setItem("amberquill-prompted", "1"); } catch { /* ignore */ }
            setShow(true);
        }, 2500);
        return () => clearTimeout(timer);
    }, [ready]);

    function done() {
        try { localStorage.setItem(ASKED, String(Date.now())); } catch { /* ignore */ }
        setShow(false);
    }

    if (!show) return null;

    return (
        <div className="rate-prompt" role="dialog" aria-label={t("Rate the app")}>
            <button className="rate-close" onClick={done} aria-label={t("Not now")}><X size={16} /></button>
            <p className="rate-title">{t("Enjoying AMBERQUILL?")}</p>
            <p className="rate-sub">{t("Tap a star to rate the app.")}</p>
            <div className="rate-stars">
                {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} onClick={() => { done(); onRate(n); }} aria-label={plural(n, "{n} star", "{n} stars")}>
                        <Star size={28} strokeWidth={1.4} />
                    </button>
                ))}
            </div>
            <button className="text-button rate-later" onClick={done}>{t("NOT NOW")}</button>
        </div>
    );
}
