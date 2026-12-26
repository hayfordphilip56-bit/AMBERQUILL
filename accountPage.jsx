import React, { useEffect, useRef, useState } from "react";
import {
    ArrowLeft, Camera, ChevronRight, ChevronDown, Package, Star, Clock, MessageCircle, Instagram, Mail, LogOut, UserRound, Trash2
} from "lucide-react";
import { accountToken, uploadProfilePicture, removeProfilePicture } from "./auth.jsx";
import { Stars } from "./reviews.jsx";
import { photo as pic } from "./images.js";
import { t, plural, locale, LanguagePicker } from "./i18n.jsx";
import { NotificationSwitch } from "./notify.jsx";

const day = at => new Date(at).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
const initials = name => (name || "").trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "";

// The customer's round picture: their photo, or their initials, or a plain figure.
export function Avatar({ user, size = 22 }) {
    if (user?.photo) return <img className="avatar-img" src={user.photo} alt="" referrerPolicy="no-referrer" />;
    const letters = initials(user?.name);
    return letters ? <span className="avatar-letters">{letters}</span> : <UserRound size={size} />;
}

function ProfileCard({ user }) {
    const input = useRef(null);
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");

    async function choose(e) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setError(""); setBusy("upload");
        try { await uploadProfilePicture(file); } catch (err) { setError(err.message); } finally { setBusy(""); }
    }

    async function remove() {
        setError(""); setBusy("remove");
        try { await removeProfilePicture(); } catch { setError(t("Couldn't remove it. Please try again.")); } finally { setBusy(""); }
    }

    return (
        <section className="acct-profile">
            <button className={`acct-photo ${busy ? "busy" : ""}`} onClick={() => input.current?.click()} aria-label={user.photo ? t("Change profile picture") : t("Add a profile picture")} disabled={!!busy}>
                <Avatar user={user} size={34} />
                <span className="acct-camera"><Camera size={15} /></span>
            </button>
            <input ref={input} type="file" accept="image/*" onChange={choose} hidden />
            <div className="acct-who">
                <b>{user.name || t("AMBERQUILL customer")}</b>
                <small>{user.email}</small>
                <small>{t("Signed in with {provider}", { provider: user.provider })}</small>
                <div className="acct-photo-actions">
                    <button className="text-button" onClick={() => input.current?.click()} disabled={!!busy}>
                        {busy === "upload" ? t("SAVING…") : user.photo ? t("CHANGE PHOTO") : t("ADD PHOTO")}
                    </button>
                    {user.ownPhoto && <button className="text-button" onClick={remove} disabled={!!busy}>{busy === "remove" ? t("REMOVING…") : t("REMOVE")}</button>}
                </div>
                {error && <p className="form-error" role="alert">{error}</p>}
            </div>
        </section>
    );
}

function Row({ icon: Icon, label, note, onClick, open, children }) {
    return (
        <li className={`acct-row ${open ? "open" : ""}`}>
            <button onClick={onClick} aria-expanded={children ? open : undefined}>
                <span className="acct-row-icon"><Icon size={19} strokeWidth={1.7} /></span>
                <span className="acct-row-text"><b>{label}</b>{note && <small>{note}</small>}</span>
                {children ? <ChevronDown size={18} className="acct-chev" /> : <ChevronRight size={18} className="acct-chev" />}
            </button>
            {open && children}
        </li>
    );
}

function ReviewsView({ orders, products, onProduct }) {
    const [state, setState] = useState("loading"); // loading | ready | error
    const [reviews, setReviews] = useState([]);

    useEffect(() => {
        let gone = false;
        (async () => {
            try {
                const token = await accountToken();
                const res = await fetch("/api/reviews?mine=1", { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" });
                if (!res.ok) throw new Error();
                const body = await res.json();
                if (!gone) { setReviews(body.reviews || []); setState("ready"); }
            } catch {
                if (!gone) setState("error");
            }
        })();
        return () => { gone = true; };
    }, []);

    async function remove(review) {
        if (!confirm(t("Delete your review of {name}?", { name: review.productName || t("this piece") }))) return;
        const token = await accountToken();
        const res = await fetch(`/api/reviews?id=${encodeURIComponent(review.id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setReviews(list => list.filter(r => r.id !== review.id));
    }

    // Pieces from your orders that you haven't reviewed yet.
    const reviewed = new Set(reviews.map(r => String(r.productId)));
    const toReview = [...new Set(orders.flatMap(o => o.items.map(i => String(i.id))))]
        .filter(id => !reviewed.has(id))
        .map(id => products.find(p => String(p.id) === id))
        .filter(Boolean);

    return (
        <>
            {state === "ready" && toReview.length > 0 && (
                <section className="acct-section">
                    <h3>{t("PIECES TO REVIEW")}</h3>
                    <ul className="acct-to-review">
                        {toReview.map(p => (
                            <li key={p.id}>
                                <img {...pic(p.image, "thumb")} alt="" />
                                <span>{p.name}</span>
                                <button className="text-button" onClick={() => onProduct(p)}>{t("WRITE A REVIEW")}</button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section className="acct-section">
                <h3>{t("YOUR REVIEWS")}{state === "ready" ? ` (${reviews.length})` : ""}</h3>
                {state === "loading" && <p className="acct-muted">{t("Loading…")}</p>}
                {state === "error" && <p className="acct-muted">{t("Couldn't load your reviews. Check your internet and try again.")}</p>}
                {state === "ready" && reviews.length === 0 && (
                    <p className="acct-muted">{t("You haven't written any reviews yet. Open a piece and tap Write a review under Reviews. Reviews you write while signed in show up here.")}</p>
                )}
                {state === "ready" && reviews.length > 0 && (
                    <ul className="acct-reviews">
                        {reviews.map(r => {
                            const product = products.find(p => String(p.id) === String(r.productId));
                            return (
                                <li key={r.id}>
                                    <div className="acct-review-top">
                                        <b>{r.productName || product?.name || t("A piece")}</b>
                                        <span>{day(r.at)}</span>
                                    </div>
                                    <Stars value={r.rating} size={14} />
                                    <p>{r.text}</p>
                                    <div className="acct-review-actions">
                                        {product && <button className="text-button" onClick={() => onProduct(product)}>{t("VIEW PIECE")}</button>}
                                        <button className="text-button" onClick={() => remove(r)}><Trash2 size={13} /> {t("DELETE")}</button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </>
    );
}

export default function AccountPage({ account, orders, products, historyCount, contact, onClose, onSignIn, onOrders, onHistory, onProduct, onPrivacy, onHelp }) {
    const [view, setView] = useState("home"); // home | reviews
    const [contactOpen, setContactOpen] = useState(false);
    const [confirmOut, setConfirmOut] = useState(false);
    const { user } = account;
    const body = useRef(null);

    useEffect(() => { body.current?.scrollTo(0, 0); }, [view]);

    function openReviews() {
        if (account.enabled && !user) return onSignIn(t("Sign in to see your reviews and the pieces you can review."));
        setView("reviews");
    }

    return (
        <div className="acct-page" role="dialog" aria-modal="true" aria-labelledby="acct-title">
            <div className="acct-bar">
                <button className="acct-back" onClick={view === "home" ? onClose : () => setView("home")} aria-label={view === "home" ? t("Close account") : t("Back to account")}>
                    <ArrowLeft size={22} />
                </button>
                <h2 id="acct-title">{view === "home" ? t("MY ACCOUNT") : t("REVIEWS")}</h2>
            </div>

            <div className="acct-body" ref={body}>
                {view === "reviews" ? (
                    <ReviewsView orders={orders} products={products} onProduct={onProduct} />
                ) : (
                    <>
                        {user ? <ProfileCard user={user} /> : account.enabled && (
                            <section className="acct-signin">
                                <span className="acct-signin-icon"><UserRound size={30} /></span>
                                <b>{t("Welcome to AMBERQUILL")}</b>
                                <p>{t("Sign in or create a free account to place orders, add a profile picture and keep track of your reviews.")}</p>
                                <button className="checkout" onClick={() => onSignIn("")}>{t("SIGN IN / CREATE ACCOUNT")}</button>
                            </section>
                        )}

                        <ul className="acct-rows">
                            <Row icon={Package} label={t("My orders")} note={orders.length ? plural(orders.length, "{n} order on this device", "{n} orders on this device") : t("No orders yet")} onClick={onOrders} />
                            <Row icon={Star} label={t("Reviews")} note={t("Your reviews and pieces to review")} onClick={openReviews} />
                            <Row icon={Clock} label={t("History")} note={historyCount ? t("{n} things you looked at recently", { n: historyCount }) : t("Pieces, searches and pages you visit")} onClick={onHistory} />
                            <Row icon={MessageCircle} label={t("Contact us")} note={t("WhatsApp, Instagram or email")} onClick={() => setContactOpen(o => !o)} open={contactOpen}>
                                <div className="acct-contact">
                                    <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(t("Hi AMBERQUILL, I have a question."))}`} target="_blank" rel="noopener noreferrer">
                                        <MessageCircle size={16} /> <span>WhatsApp<small>{t("Chat or order with us")}</small></span>
                                    </a>
                                    <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noopener noreferrer">
                                        <Instagram size={16} /> <span>Instagram<small>@{contact.instagram}</small></span>
                                    </a>
                                    <a href={`mailto:${contact.email}`}>
                                        <Mail size={16} /> <span>{t("Email")}<small>{contact.email}</small></span>
                                    </a>
                                </div>
                            </Row>
                            <NotificationSwitch onHelp={onHelp} />
                            <li className="acct-row acct-lang">
                                <div className="acct-lang-inner">
                                    <span className="acct-row-text"><b>{t("Language")}</b><small>English · Français</small></span>
                                    <LanguagePicker />
                                </div>
                            </li>
                        </ul>

                        {user && (confirmOut ? (
                            <div className="acct-signout-confirm">
                                <p>{t("Sign out on this device?")}</p>
                                <button className="text-button" onClick={async () => { await account.signOut(); setConfirmOut(false); }}>{t("YES, SIGN OUT")}</button>
                                <button className="text-button" onClick={() => setConfirmOut(false)}>{t("CANCEL")}</button>
                            </div>
                        ) : (
                            <button className="text-button acct-signout" onClick={() => setConfirmOut(true)}><LogOut size={14} /> {t("SIGN OUT")}</button>
                        ))}
                        {onPrivacy && <p className="acct-privacy"><a href="#privacy" onClick={onPrivacy}>{t("Privacy policy")}</a></p>}
                    </>
                )}
            </div>
        </div>
    );
}
