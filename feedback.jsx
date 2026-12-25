import React, { useState } from "react";
import { X, Check, Star } from "lucide-react";

const LABELS = ["Tap a star", "Poor", "Okay", "Good", "Great", "Love it!"];

// "Tell us what you think" panel. Only the owner sees what is sent (owner dashboard).
export default function FeedbackPanel({ onClose, whatsapp, startRating = 0 }) {
    const [rating, setRating] = useState(startRating);
    const [message, setMessage] = useState("");
    const [name, setName] = useState("");
    const [contact, setContact] = useState("");
    const [trap, setTrap] = useState("");
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");

    async function submit(e) {
        e.preventDefault();
        if (!rating && message.trim().length < 3) return setError("Please tap the stars to rate the app, or write a few words.");
        setSending(true);
        setError("");
        try {
            const res = await fetch("/api/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rating, message, name, contact, page: location.hash || "#home", website: trap })
            });
            if (res.status === 429) throw new Error("You've sent a lot of feedback already. Please try again later.");
            if (!res.ok) throw new Error("Couldn't send it right now. Please try again, or message us on WhatsApp.");
            try { localStorage.setItem("amberquill-rated", String(Date.now())); } catch { /* ignore */ }
            setSent(true);
        } catch (err) {
            setError(err.message);
        } finally {
            setSending(false);
        }
    }

    return (
        <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cart-panel feedback-panel" role="dialog" aria-labelledby="feedback-title">
                <div className="cart-heading">
                    <h2 id="feedback-title">FEEDBACK</h2>
                    <button onClick={onClose} aria-label="Close"><X /></button>
                </div>

                {sent ? (
                    <div className="feedback-done">
                        <span className="feedback-tick"><Check size={30} strokeWidth={2.5} /></span>
                        <h3>Thank you!</h3>
                        <p>We read every message. It helps us make AMBERQUILL better for you.</p>
                        <button className="checkout" onClick={onClose}>BACK TO THE SHOP</button>
                    </div>
                ) : (
                    <form className="feedback-form" onSubmit={submit}>
                        <p className="feedback-intro">How are you finding AMBERQUILL? Tell us what you love, what's missing, or what we can do better.</p>

                        <fieldset className="star-pick app-rate">
                            <legend>Rate the AMBERQUILL app</legend>
                            <div>
                                {[1, 2, 3, 4, 5].map(n => (
                                    <button type="button" key={n} className={n <= rating ? "on" : ""} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={n === rating}>
                                        <Star size={34} fill={n <= rating ? "currentColor" : "none"} strokeWidth={1.4} />
                                    </button>
                                ))}
                            </div>
                            <p className="app-rate-label" aria-live="polite">{LABELS[rating]}</p>
                        </fieldset>

                        <label>Anything to tell us? <i>(optional)</i><textarea value={message} onChange={e => setMessage(e.target.value)} rows={5} maxLength={1500} placeholder="Products, sizes, delivery, the website…" /></label>
                        <label>Name <i>(optional)</i><input value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" /></label>
                        <label>Phone or email <i>(optional, if you'd like a reply)</i><input value={contact} onChange={e => setContact(e.target.value)} maxLength={80} autoComplete="tel" /></label>
                        <label className="trap" aria-hidden="true">Website<input value={trap} onChange={e => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" /></label>

                        {error && <p className="form-error" role="alert">{error}</p>}
                        <button className="checkout" disabled={sending}>{sending ? "SENDING…" : "SEND FEEDBACK"}</button>
                        <a className="ask-link" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">Prefer to chat? Message us on WhatsApp →</a>
                    </form>
                )}
            </div>
        </div>
    );
}
