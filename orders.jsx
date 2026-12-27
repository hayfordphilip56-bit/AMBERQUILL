import React, { useEffect, useState } from "react";
import { X, Package, ChevronDown, Copy, MessageCircle, RotateCcw, Trash2, CheckCircle2, Check } from "lucide-react";
import { sendTo } from "./checkout.jsx";
import { isKnust } from "./delivery.js";
import { reportSent, reportPaid, fetchStatuses } from "./orderSync.js";
import PayStatus, { awaitingConfirmation } from "./payStatus.jsx";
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

// Where an order is, confirmed step by step by the shop in the owner dashboard.
const STAGES = [["received", "Order received"], ["processing", "Processing"], ["delivery", "On delivery"], ["delivered", "Delivered"]];
const stageOf = o => (STAGES.some(([k]) => k === o.stage) ? o.stage : o.done ? "delivered" : "received");
const shortWhen = at => new Date(at).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function StageChain({ order }) {
    const current = STAGES.findIndex(([k]) => k === stageOf(order));
    return (
        <ol className="order-chain" aria-label={t("Order progress")}>
            {STAGES.map(([key, label], i) => {
                const at = i === 0 ? order.at : order.stageAt?.[key];
                return (
                    <li key={key} className={i < current ? "done" : i === current ? "current" : ""} aria-current={i === current ? "step" : undefined}>
                        <span className="chain-dot">{i <= current && <Check size={12} strokeWidth={3} />}</span>
                        <span className="chain-label">{t(label)}</span>
                        {i <= current && at ? <small>{shortWhen(at)}</small> : null}
                    </li>
                );
            })}
        </ol>
    );
}

function OrderCard({ order, whatsapp, open, onToggle, onReorder, onRemove, onSent, onPaidSent }) {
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
                    <b>{order.code}{order.paid ? <em className="order-paid-tag">{t("PAID")}</em> : awaitingConfirmation(order) ? <em className="order-confirming-tag"><span className="pay-spinner small" aria-hidden="true" />{t("CONFIRMING")}</em> : order.sent === false && <em className="order-unsent-tag">{t("NOT FORWARDED")}</em>}</b>
                    <small>{when(order.at)} · {plural(count, "{n} item", "{n} items")}</small>
                    <small className="order-total">{money(order.total)} {isKnust(order.delivery?.area) ? t("· free delivery") : t("+ delivery")}</small>
                    <small className={`order-stage-line stage-${stageOf(order)}`}>{t(STAGES.find(([k]) => k === stageOf(order))[1])}</small>
                </span>
                <ChevronDown size={18} className="order-chevron" />
            </button>

            {open && (
                <div className="order-details">
                    <StageChain order={order} />
                    {order.sent === false && !order.paid && (
                        <p className="order-unsent" role="alert">{t("Order details not forwarded yet. Tap Forward order details to WhatsApp below, so we can clarify anything we need to.")}</p>
                    )}
                    {order.paid ? (
                        <p className="order-status order-status-paid">
                            <CheckCircle2 size={16} className="order-paid-icon" />
                            <span><b>{t("Payment confirmed")}</b>{order.paidAt ? ` · ${when(order.paidAt)}` : ""}. {stageOf(order) === "delivered" ? t("This order is complete. Thank you!") : stageOf(order) === "delivery" ? t("Your order is on its way to you.") : t("We're getting your order ready, and we'll contact you on WhatsApp if anything needs clarifying.")}</span>
                        </p>
                    ) : (
                        <>
                            <p className="order-status">
                                <span className="order-dot" /> {t("Placed. We confirm your payment here once it arrives. Your order details on WhatsApp are only so we can clarify your size, delivery fee and delivery time.")}
                            </p>
                            <PayStatus order={order} amount={money(order.total)} number={sendTo(order.payment?.method).number} onPaidSent={onPaidSent} />
                        </>
                    )}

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
                        {order.paid && <p className="order-paid-line"><CheckCircle2 size={14} /> {t("Received by AMBERQUILL")}</p>}
                        <p>{order.paid ? t("Paid") : t("Send")} <b>{money(order.total)}</b> {t("with {method} to", { method: sendTo(order.payment?.method).name })}</p>
                        {order.paid ? <p><b>{sendTo(order.payment?.method).number}</b></p> : (
                            <button type="button" className="pay-number" onClick={() => copy(sendTo(order.payment?.method).number, "number")}>
                                {sendTo(order.payment?.method).number} <Copy size={14} /> <span>{copied === "number" ? t("Copied") : t("Copy")}</span>
                            </button>
                        )}
                        <p>{t("Reference")}: <b>{order.code}</b>{" "}
                            <button type="button" className="order-copy" onClick={() => copy(order.code, "code")}>{copied === "code" ? t("Copied") : t("Copy")}</button>
                        </p>
                    </div>

                    {order.delivery && (
                        <div className="order-block">
                            <h4>{t("DELIVERY TO")}</h4>
                            <p>{order.delivery.name} · {order.delivery.phone}</p>
                            {(order.delivery.address || order.delivery.area) && <p>{[order.delivery.address, order.delivery.area].filter(Boolean).join(", ")}</p>}
                            {order.delivery.notes && <p className="order-notes">“{order.delivery.notes}”</p>}
                        </div>
                    )}

                    <div className="order-actions">
                        <a className="checkout" href={wa(order.message)} target="_blank" rel="noopener noreferrer" onClick={onSent}>
                            <MessageCircle size={16} /> {t("FORWARD ORDER DETAILS TO WHATSAPP")}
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

    // Ask the shop whether payment has been confirmed for the orders on this device: once when the
    // list opens, then every 15 seconds while a payment is waiting to be confirmed.
    const waiting = orders.some(awaitingConfirmation);
    const [tick, setTick] = useState(0);
    useEffect(() => {
        if (!waiting) return;
        const timer = setInterval(() => setTick(n => n + 1), 15000);
        return () => clearInterval(timer);
    }, [waiting]);
    useEffect(() => {
        let live = true;
        const codes = orders.filter(o => !o.done).map(o => o.code);
        fetchStatuses(codes).then(statuses => {
            if (!live || !Object.keys(statuses).length) return;
            setOrders(list => list.map(o => {
                const s = statuses[o.code];
                if (!s) return o;
                const next = { ...o, paid: s.paid, paidAt: s.paidAt, done: s.done, stage: s.stage || (s.done ? "delivered" : "received"), stageAt: s.stageAt || {}, customerPaid: Boolean(s.customerPaid) };
                const keys = ["paid", "paidAt", "done", "stage", "stageAt", "customerPaid"];
                return keys.some(k => JSON.stringify(o[k] ?? null) !== JSON.stringify(next[k] ?? null)) ? next : o;
            }));
        });
        return () => { live = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick]);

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
                                    onPaidSent={() => { reportPaid(order.code); setOrders(list => list.map(o => (o.code === order.code ? { ...o, paymentSent: true, paymentSentAt: Date.now() } : o))); }}
                                    onSent={() => { if (!order.sent) reportSent(order.code); setOrders(list => list.map(o => (o.code === order.code ? { ...o, sent: true } : o))); }}
                                />
                            ))}
                        </ul>
                        <p className="orders-note">{t("This list is saved on this device.")}</p>
                    </>
                )}
            </div>
        </div>
    );
}
