import React, { useEffect, useState } from "react";
import { accountToken, accountName } from "./auth.jsx";
import { Star } from "lucide-react";
import { t, plural, locale } from "./i18n.jsx";

export function Stars({ value, size = 14 }) {
    return (
        <span className="stars" role="img" aria-label={t("{n} out of 5 stars", { n: value })}>
            {[1, 2, 3, 4, 5].map(n => (
                <Star key={n} size={size} fill={n <= Math.round(value) ? "currentColor" : "none"} strokeWidth={1.6} />
            ))}
        </span>
    );
}

const ago = at => {
    const days = Math.floor((Date.now() - at) / 864e5);
    if (days < 1) return t("Today");
    if (days < 2) return t("Yesterday");
    if (days < 30) return t("{n} days ago", { n: days });
    return new Date(at).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
};

// Customer reviews for one product: average, list, and a form to add one.
export default function Reviews({ product, whatsapp }) {
    const [data, setData] = useState({ reviews: [], count: 0, average: 0 });
    const [state, setState] = useState("loading"); // loading | ready | off
    const [formOpen, setFormOpen] = useState(false);
    const [rating, setRating] = useState(0);
    const [name, setName] = useState("");
    const [text, setText] = useState("");
    const [trap, setTrap] = useState("");
    const [sending, setSending] = useState(false);
    const [message, setMessage] = useState(null); // { kind: "ok" | "error", text }

    useEffect(() => {
        let gone = false;
        fetch(`/api/reviews?product=${encodeURIComponent(product.id)}`, { cache: "no-store" })
            .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
            .then(d => { if (!gone) { setData(d); setState("ready"); } })
            .catch(() => { if (!gone) setState("off"); });
        return () => { gone = true; };
    }, [product.id]);

    async function submit(e) {
        e.preventDefault();
        if (!rating) return setMessage({ kind: "error", text: t("Please tap the stars to give a rating.") });
        if (!name.trim() || text.trim().length < 3) return setMessage({ kind: "error", text: t("Please add your name and a few words.") });
        setSending(true);
        setMessage(null);
        try {
            const token = await accountToken();
            const res = await fetch("/api/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                body: JSON.stringify({ productId: product.id, productName: product.name, name, rating, text, website: trap })
            });
            if (res.status === 429) throw new Error(t("Too many reviews from this connection. Please try again later."));
            if (!res.ok) throw new Error(t("Couldn't send your review. Please try again, or tell us on WhatsApp."));
            const { review } = await res.json();
            if (review) {
                setData(d => {
                    const reviews = [review, ...d.reviews];
                    const average = Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
                    return { reviews, count: reviews.length, average };
                });
            }
            setState("ready");
            setFormOpen(false);
            setRating(0); setName(""); setText("");
            setMessage({ kind: "ok", text: t("Thank you! Your review is up.") });
        } catch (err) {
            setMessage({ kind: "error", text: err.message });
        } finally {
            setSending(false);
        }
    }

    return (
        <section className="reviews" aria-labelledby={`reviews-${product.id}`}>
            <div className="reviews-head">
                <div>
                    <h3 id={`reviews-${product.id}`}>{t("REVIEWS")}</h3>
                    {data.count > 0 ? (
                        <p className="reviews-summary"><Stars value={data.average} /> <b>{data.average.toFixed(1)}</b> · {plural(data.count, "{n} review", "{n} reviews")}</p>
                    ) : (
                        <p className="reviews-summary">{state === "loading" ? t("Loading reviews…") : t("No reviews yet. Be the first!")}</p>
                    )}
                </div>
                {!formOpen && <button className="text-button" onClick={() => { setFormOpen(true); setMessage(null); accountName().then(n => n && setName(v => v || n)); }}>{t("WRITE A REVIEW")}</button>}
            </div>

            {message && <p className={`review-msg ${message.kind}`} role={message.kind === "error" ? "alert" : "status"}>{message.text}</p>}

            {formOpen && (
                <form className="review-form" onSubmit={submit}>
                    <fieldset className="star-pick">
                        <legend>{t("Your rating")}</legend>
                        {[1, 2, 3, 4, 5].map(n => (
                            <button type="button" key={n} className={n <= rating ? "on" : ""} onClick={() => setRating(n)} aria-label={plural(n, "{n} star", "{n} stars")} aria-pressed={n === rating}>
                                <Star size={28} fill={n <= rating ? "currentColor" : "none"} strokeWidth={1.5} />
                            </button>
                        ))}
                    </fieldset>
                    <label>{t("Your name")}<input value={name} onChange={e => setName(e.target.value)} maxLength={40} autoComplete="given-name" /></label>
                    <label>{t("Your review")}<textarea value={text} onChange={e => setText(e.target.value)} maxLength={800} rows={4} placeholder={t("How does it fit, feel and look?")} /></label>
                    <label className="trap" aria-hidden="true">Website<input value={trap} onChange={e => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" /></label>
                    <div className="review-actions">
                        <button className="checkout" disabled={sending}>{sending ? t("SENDING…") : t("POST REVIEW")}</button>
                        <button type="button" className="text-button" onClick={() => setFormOpen(false)}>{t("CANCEL")}</button>
                    </div>
                </form>
            )}

            {data.reviews.length > 0 && (
                <ul className="review-list">
                    {data.reviews.slice(0, 20).map(r => (
                        <li key={r.id}>
                            <div className="review-top"><Stars value={r.rating} size={13} /><span>{ago(r.at)}</span></div>
                            <p className="review-text">{r.text}</p>
                            <p className="review-name">{r.name}</p>
                        </li>
                    ))}
                </ul>
            )}

            {state === "off" && !data.count && (
                <p className="review-note">{t("Bought this already? You can also send us your thoughts on")} <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
            )}
        </section>
    );
}
