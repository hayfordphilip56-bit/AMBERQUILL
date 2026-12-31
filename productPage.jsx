import React, { useState, useEffect } from "react";
import { X, ChevronLeft, ChevronRight, Check, Heart, Share2 } from "lucide-react";
import { chartFor, formatRange } from "./sizeGuide.js";
import Reviews from "./reviews.jsx";
import { photo as pic } from "./images.js";
import { LOW_STOCK, unitsFor } from "./stock.js";
import { t } from "./i18n.jsx";

export const money = n => `GH₵${n.toFixed(2)}`;
export const priceLabel = product => (product.comingSoon ? t("Price coming soon") : money(product.price));

export default function ProductPage({ product, whatsapp, onClose, onAdd, onViewBag, saved, onToggleSave }) {
    const [photo, setPhoto] = useState(0);
    const [shareNote, setShareNote] = useState("");

    // Share this product: the phone's share sheet (WhatsApp, Instagram, SMS…); on computers, copy the link.
    // The link opens straight to this product.
    async function share() {
        const url = `https://amberquill.vercel.app/#product-${encodeURIComponent(product.id)}`;
        const text = t("Check out the {name} from AMBERQUILL", { name: product.name });
        if (navigator.share) {
            try { await navigator.share({ title: `${product.name} · AMBERQUILL`, text, url }); } catch { /* closed the share sheet */ }
            return;
        }
        try {
            await navigator.clipboard.writeText(url);
            setShareNote(t("Link copied"));
        } catch {
            window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
        }
    }

    useEffect(() => {
        if (!shareNote) return;
        const timer = setTimeout(() => setShareNote(""), 2500);
        return () => clearTimeout(timer);
    }, [shareNote]);
    const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : "");
    const [error, setError] = useState("");
    const [added, setAdded] = useState(false);
    const [guideOpen, setGuideOpen] = useState(false);
    const [unit, setUnit] = useState("cm");
    const chart = chartFor(product);

    const photos = product.images;
    const needsSize = product.sizes.length > 0;
    // Units left of the chosen size (null = not counted by size).
    const sizeLeft = size ? product.sizeLeft[size] ?? null : null;
    const unavailable = product.soldOut || product.comingSoon;

    // Close with the Escape key, flick photos with the arrow keys.
    useEffect(() => {
        function onKey(e) {
            if (e.key === "Escape") onClose();
            if (e.key === "ArrowRight") setPhoto(p => (p + 1) % photos.length);
            if (e.key === "ArrowLeft") setPhoto(p => (p - 1 + photos.length) % photos.length);
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [photos.length, onClose]);

    function add() {
        if (needsSize && !size) {
            setError(t("Please choose a size."));
            return;
        }
        if (!onAdd(product, size || null)) {
            const left = unitsFor(product, size) ?? 0;
            setError(left > 0 ? t("That's all we have left: {n} already in your cart.", { n: left }) : t("Size {s}, sold out", { s: size }));
            return;
        }
        setError("");
        setAdded(true);
    }

    const askText = size
        ? t("Hi AMBERQUILL, I'm interested in the {name} (size {size}).", { name: product.name, size })
        : t("Hi AMBERQUILL, I'm interested in the {name}.", { name: product.name });

    let buttonText = t("ADD TO CART");
    if (product.soldOut) buttonText = t("OUT OF STOCK");
    else if (product.comingSoon) buttonText = t("PRICE COMING SOON");

    return (
        <div className="overlay product-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="product-page" role="dialog" aria-label={product.name}>
                <button className="product-close" onClick={onClose} aria-label={t("Close")}><X /></button>

                <div className="gallery">
                    <div className="gallery-main">
                        <img {...pic(photos[photo], "main")} fetchPriority="high" alt={t("{name}, photo {n}", { name: product.name, n: photo + 1 })} />
                        {product.soldOut && <span className="badge">{t("OUT OF STOCK")}</span>}
                        {photos.length > 1 && (
                            <>
                                <button className="gallery-arrow left" onClick={() => setPhoto((photo - 1 + photos.length) % photos.length)} aria-label={t("Previous photo")}><ChevronLeft /></button>
                                <button className="gallery-arrow right" onClick={() => setPhoto((photo + 1) % photos.length)} aria-label={t("Next photo")}><ChevronRight /></button>
                            </>
                        )}
                    </div>
                    {photos.length > 1 && (
                        <div className="thumbs">
                            {photos.map((src, i) => (
                                <button key={src + i} className={i === photo ? "active" : ""} onClick={() => setPhoto(i)} aria-label={t("Show photo {n}", { n: i + 1 })}>
                                    <img {...pic(src, "thumb")} loading="lazy" alt="" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="product-info">
                    <div className="product-title-row">
                        <div>
                            <p className="brand">{product.brand}</p>
                            <h2>{product.name}</h2>
                        </div>
                        <div className="product-title-actions">
                            <button className="wishlist page-heart page-share" onClick={share} aria-label={t("Share {name}", { name: product.name })}>
                                <Share2 size={19} />
                            </button>
                            <button
                                className={`wishlist page-heart ${saved ? "saved" : ""}`}
                                onClick={onToggleSave}
                                aria-label={saved ? t("Remove from saved") : t("Save this item")}
                                aria-pressed={saved}
                            >
                                <Heart size={20} fill={saved ? "currentColor" : "none"} />
                            </button>
                            {shareNote && <span className="share-copied" role="status">{shareNote}</span>}
                        </div>
                    </div>
                    <p className={`product-price ${product.comingSoon ? "soon" : ""}`}>{priceLabel(product)}</p>
                    {product.soldOut
                        ? <p className="units-left out">{t("Out of stock")}</p>
                        : product.left > 0 && <p className={`units-left ${product.left <= LOW_STOCK ? "low" : ""}`}>{product.left <= LOW_STOCK ? t("Only {n} left", { n: product.left }) : t("{n} in stock", { n: product.left })}</p>}

                    {product.description && <p className="product-description">{product.description}</p>}

                    {needsSize && (
                        <div className="sizes">
                            <p>{t("SIZE")} {size && <span>— {size}</span>}{sizeLeft !== null && <span className={`size-left ${sizeLeft <= LOW_STOCK ? "low" : ""}`}> · {sizeLeft === 0 ? t("Out of stock") : sizeLeft <= LOW_STOCK ? t("Only {n} left", { n: sizeLeft }) : t("{n} in stock", { n: sizeLeft })}</span>}</p>
                            <div>
                                {product.sizes.map(s => {
                                    const out = product.soldOut || (product.soldOutSizes || []).includes(s);
                                    return (
                                        <button
                                            key={s}
                                            className={size === s ? "active" : ""}
                                            disabled={out}
                                            onClick={() => { setSize(s); setError(""); setAdded(false); }}
                                            aria-label={out ? t("Size {s}, sold out", { s }) : t("Size {s}", { s })}
                                        >
                                            {s}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {needsSize && chart && (
                        <div className="size-guide">
                            <div className="size-guide-top">
                                <p className="size-fit">
                                    {size && chart.rows.some(r => r.values[size])
                                        ? <>{t("Size {size} fits:", { size })} {chart.rows.filter(r => r.values[size]).map(r => `${t(r.label).toLowerCase()} ${formatRange(r.values[size], unit)}`).join(" · ")}</>
                                        : t("Choose a size to see its measurements.")}
                                </p>
                                <button className="text-button" onClick={() => setGuideOpen(o => !o)} aria-expanded={guideOpen}>
                                    {guideOpen ? t("HIDE SIZE GUIDE") : t("SIZE GUIDE")}
                                </button>
                            </div>

                            {guideOpen && (
                                <div className="size-table-wrap">
                                    <div className="unit-switch" role="group" aria-label={t("Units")}>
                                        <button className={unit === "cm" ? "active" : ""} onClick={() => setUnit("cm")} aria-pressed={unit === "cm"}>CM</button>
                                        <button className={unit === "in" ? "active" : ""} onClick={() => setUnit("in")} aria-pressed={unit === "in"}>{t("INCHES")}</button>
                                    </div>
                                    <table className="size-table">
                                        <thead>
                                            <tr><th scope="col">{t("Size")}</th>{product.sizes.map(s => <th scope="col" key={s} className={s === size ? "active" : ""}>{s}</th>)}</tr>
                                        </thead>
                                        <tbody>
                                            {chart.rows.map(r => (
                                                <tr key={r.label}>
                                                    <th scope="row">{t(r.label)}</th>
                                                    {product.sizes.map(s => <td key={s} className={s === size ? "active" : ""}>{formatRange(r.values[s], unit)}</td>)}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    <p className="size-note">{t(chart.note)} {t("Not sure? Message us on WhatsApp with your height and chest or waist and we'll help you choose.")}</p>
                                </div>
                            )}
                        </div>
                    )}

                    {error &&<p className="form-error" role="alert">{error}</p>}

                    {added ? (
                        <div className="added">
                            <p><Check size={16} /> {size ? t("Added to your cart (size {size}).", { size }) : t("Added to your cart.")}</p>
                            <button className="checkout" onClick={onViewBag}>{t("VIEW CART & CHECKOUT")}</button>
                            <button className="text-button" onClick={onClose}>{t("CONTINUE SHOPPING")}</button>
                        </div>
                    ) : (
                        <button className="checkout" onClick={add} disabled={unavailable}>{buttonText}</button>
                    )}

                    <ul className="product-notes">
                        <li>{t("Pay with MTN MoMo (0599645349) or Telecel Cash (0506308033).")}</li>
                        <li><b>{t("Delivery to KNUST campus is free.")}</b></li>
                        <li>{t("We deliver nationwide across Ghana. Delivery fee and time vary based on your location, and we'll clarify both with you on WhatsApp.")}</li>
                    </ul>

                    <a className="ask-link" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(askText)}`} target="_blank" rel="noopener noreferrer">
                        {t("Questions about this item? Ask us on WhatsApp →")}
                    </a>

                    <Reviews product={product} whatsapp={whatsapp} />
                </div>
            </div>
        </div>
    );
}
