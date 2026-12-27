import React, { useState } from "react";
import { X, Package, ChevronDown, Copy, MessageCircle, RotateCcw, Trash2 } from "lucide-react";
import { payment, methodName } from "./checkout.jsx";
import { photo as pic } from "./images.js";
import { t, plural, locale } from "./i18n.jsx";

// "My orders": orders placed on this device, newest first. Kept only on this phone or computer.
const STORE = "amberquill-orders";
const MAX = 50;

const money = n => `GH₵${Number(n).toFixed(2)}`;
const when = at => new Date(at).toLocaleString(locale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function loadOrders() {
    try {
        const list = JSON.parse(localStorage.getItem(STORE) || "[]");
        return Array.isArray(list) ? list.filter(o => o && o.code && Array.isArray(o.items)).slice(0, MAX) : [];
    } catch {
        return [];
    }
}

export function saveOrders(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list.slice(0, MAX))); } catch { /* storage unavailable */ }
}

function OrderCard({ order, whatsapp, open, onToggle, onReorder, onRemove, onSent }) {
    const [copied, setCopied] = useState("");
    const count = order.items.reduce((s, i) => s + i.qty, 0);
    const wa = text => `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`;

    async function copy(value, what) {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(what);
            setTimeout(() => setCopied(""), 1800);
        } catch { /* number is visible to copy by hand */ }
    }

    return (
        <li className={`order-card ${open ? "open" : ""}`}>
            <button className="order-summary" onClick={onToggle} aria-expanded={open}>
                <span className="order-thumbs" aria-hidden="true">
                    {order.items.slice(0, 3).map((i, n) => <img key={n} {...pic(i.image, "thumb")} alt="" loading="lazy" />)}
                </span>
                <span className="order-main">
                    <b>{order.code}{order.sent === false && <em className="order-unsent-tag">{t("NOT SENT")}</em>}</b>
                    <small>{when(order.at)} · {plural(count, "{n} item", "{n} items")}</small>
                    <small className="order-total">{money(order.total)} {t("+ delivery")}</small>
                </span>
                <ChevronDown size={18} className="order-chevron" />
            </button>

            {open && (
                <div className="order-details">
                    {order.sent === false && (
                        <p className="order-unsent" role="alert">{t("Not sent to us yet. Tap Send order on WhatsApp below so we can process it.")}</p>
                    )}
                    <p className="order-status">
                        <span className="order-dot" /> {order.payment?.paid
                            ? t("Paid. We confirm the delivery fee and delivery time with you on WhatsApp.")
                            : t("Placed. We confirm payment, delivery fee and delivery time with you on WhatsApp.")}
                    </p>

                    <ul className="order-items">
                        {order.items.map((i, n) => (
                            <li key={n}>
                                <span>{i.qty} × {i.name}{i.size ? ` (${t("Size {s}", { s: i.size })})` : ""}</span>
                                <span>{money(i.price * i.qty)}</span>
                            </li>
                        ))}
                        <li className="order-items-total"><span>{t("Items total")}</span><span>{money(order.total)}</span></li>
                    </ul>

                    <div className="order-block">
                        <h4>{t("PAYMENT")}</h4>
                        {order.payment?.paid ? (
                            <p>{t("Paid {amount} with {method}", { amount: money(order.payment.amount || order.total), method: methodName(order.payment.method) })} ✓<br />
                                <small>{t("Paystack reference")}: {order.payment.reference}</small></p>
                        ) : <>
                        <p>{t("Send")} <b>{money(order.total)}</b> {t("with {method} to", { method: payment.method })}</p>
                        <button type="button" className="pay-number" onClick={() => copy(payment.number, "number")}>
                            {payment.number} <Copy size={14} /> <span>{copied === "number" ? t("Copied") : t("Copy")}</span>
                        </button>
                        <p>{t("Reference")}: <b>{order.code}</b>{" "}
                            <button type="button" className="order-copy" onClick={() => copy(order.code, "code")}>{copied === "code" ? t("Copied") : t("Copy")}</button>
                        </p>
                        </>}
                    </div>

                    {order.delivery && (
                        <div className="order-block">
                            <h4>{t("DELIVERY TO")}</h4>
                            <p>{order.delivery.name} · {order.delivery.phone}</p>
                            <p>{order.delivery.address}{order.delivery.area ? `, ${order.delivery.area}` : ""}</p>
                            {order.delivery.notes && <p className="order-notes">“{order.delivery.notes}”</p>}
                        </div>
                    )}

                    <div className="order-actions">
                        <a className="checkout" href={wa(order.message)} target="_blank" rel="noopener noreferrer" onClick={onSent}>
                            <MessageCircle size={16} /> {t("SEND ORDER ON WHATSAPP")}
                        </a>
                        <a className="text-button" href={wa(t("Hi AMBERQUILL, I have a question about my order {code}.", { code: order.code }))} target="_blank" rel="noopener noreferrer">
                            {t("ASK ABOUT THIS ORDER")}
                        </a>
                        <button className="text-button" onClick={onReorder}><RotateCcw size={13} /> {t("ORDER AGAIN")}</button>
                        <button className="text-button order-remove" onClick={onRemove}><Trash2 size={13} /> {t("REMOVE")}</button>
                    </div>
                </div>
            )}
        </li>
    );
}

export default function OrdersPanel({ orders, setOrders, whatsapp, onClose, onReorder, onBrowse }) {
    const [openCode, setOpenCode] = useState(orders[0]?.code || null);

    function remove(order) {
        if (confirm(t("Remove order {code} from this device? This doesn't cancel the order.", { code: order.code }))) {
            setOrders(list => list.filter(o => o.code !== order.code));
        }
    }

    return (
        <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cart-panel orders-panel" role="dialog" aria-labelledby="orders-title">
                <div className="cart-heading">
                    <h2 id="orders-title">{t("MY ORDERS")}{orders.length ? ` (${orders.length})` : ""}</h2>
                    <button onClick={onClose} aria-label={t("Close")}><X /></button>
                </div>

                {orders.length === 0 ? (
                    <div className="saved-empty">
                        <Package size={36} strokeWidth={1.3} />
                        <p>{t("No orders yet.")}</p>
                        <p>{t("When you place an order, it will be kept here with its order number, payment details and items.")}</p>
                        <button className="checkout" onClick={onBrowse}>{t("BROWSE THE COLLECTION")}</button>
                    </div>
                ) : (
                    <>
                        <ul className="orders-list">
                            {orders.map(order => (
                                <OrderCard
                                    key={order.code}
                                    order={order}
                                    whatsapp={whatsapp}
                                    open={openCode === order.code}
                                    onToggle={() => setOpenCode(c => (c === order.code ? null : order.code))}
                                    onReorder={() => onReorder(order)}
                                    onRemove={() => remove(order)}
                                    onSent={() => setOrders(list => list.map(o => (o.code === order.code ? { ...o, sent: true } : o)))}
                                />
                            ))}
                        </ul>
                        <p className="orders-note">{t("Your orders are saved on this device only.")}</p>
                    </>
                )}
            </div>
        </div>
    );
}
