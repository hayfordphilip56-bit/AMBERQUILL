import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, X, CheckCircle, Copy, MessageCircle } from "lucide-react";
import { t, isFrench } from "./i18n.jsx";
import { isKnust } from "./delivery.js";
import DeliverySpot, { mapLink } from "./deliverySpot.jsx";
import PayStatus, { NotReached } from "./payStatus.jsx";

// The shop's own Mobile Money numbers, for customers who send the payment themselves.
export const SEND = {
    "send-mtn": { name: "MTN MoMo", short: "MTN", badge: "mtn", number: "0599645349" },
    "send-telecel": { name: "Telecel Cash", short: "Telecel", badge: "telecel", number: "0506308033" }
};
// Orders placed before these numbers (sent with GhanaPay).
const OLD_GHANAPAY = { name: "GhanaPay", short: "GhanaPay", badge: "ghanapay", number: "0506308033" };
export const sendTo = method => SEND[method] || SEND[`send-${method}`] || OLD_GHANAPAY;

export const methodName = m => sendTo(m).name;

const money = n => `GH₵${n.toFixed(2)}`;

// Short code for the order, used as the payment reference so you can match payment to order.
function makeOrderCode() {
    return "AQ-" + Math.random().toString(36).slice(2, 7).toUpperCase();
}

function orderMessage({ code, form, spot, cart, subtotal, method }) {
    return [
        `AMBERQUILL ORDER DETAILS ${code}`,
        // The message stays in English for the shop; this tells you to reply in French.
        isFrench() ? "Customer's language: French" : null,
        "",
        `Payment: to send with ${sendTo(method).name} to ${sendTo(method).number}`,
        "",
        `Name: ${form.name}`,
        `Phone: ${form.phone}`,
        form.email ? `Email: ${form.email}` : null,
        form.area ? `Area/City: ${form.area}` : null,
        spot ? `Delivery location: ${mapLink(spot)} (within about ${spot.acc} m)` : null,
        "",
        "Items:",
        ...cart.map(i => `- ${i.qty} x ${i.name}${i.size ? ` (Size ${i.size})` : ""} = ${money(i.price * i.qty)}`),
        "",
        `Items total: ${money(subtotal)}`,
        isKnust(form.area) ? "Delivery: FREE (KNUST campus)" : "Delivery: fee and time to clarify based on location",
        ...(form.notes ? ["", `Notes: ${form.notes}`] : []),
        "",
        "Forwarding my order details in case anything needs clarifying."
    ].filter(l => l !== null).join("\n");
}

// The last step of every order: the customer forwards the order details to us on WhatsApp, so we can clarify
// anything (size, delivery). Payment is confirmed in the app (My orders), not on WhatsApp.
// Until they tap the button, the order screen can't be closed.
function SendOnWhatsApp({ link, sent, onSent, onClose, nudge }) {
    if (!sent) {
        return (
            <div className={`send-gate ${nudge ? "nudge" : ""}`} key={nudge}>
                <p className="send-gate-note"><b>{t("One last step:")}</b> {t("forward your order details to us on WhatsApp, so we can clarify anything we need to.")}</p>
                <a className="checkout send-gate-btn" href={link} target="_blank" rel="noopener noreferrer" onClick={onSent}>
                    <MessageCircle size={17} /> {t("FORWARD ORDER DETAILS TO WHATSAPP")}
                </a>
            </div>
        );
    }
    return (
        <div className="send-gate done">
            <p className="send-gate-ok"><CheckCircle size={15} /> {t("WhatsApp opened with your order details. Make sure you tap send there.")}</p>
            <a className="text-button" href={link} target="_blank" rel="noopener noreferrer">{t("OPEN WHATSAPP AGAIN")}</a>
            <button className="checkout" onClick={onClose}>{t("CONTINUE SHOPPING")}</button>
        </div>
    );
}

export default function Checkout({ customer, cart, subtotal, blocked, whatsapp, orders = [], onBack, onClose, onComplete, onSent, onPaid, onLock, nudge }) {
    const [paidSent, setPaidSent] = useState(false);
    // Signed-in customers get their name and email filled in.
    const [form, setForm] = useState({ name: customer?.name || "", phone: "", email: customer?.email || "", area: "", notes: "" });
    // The name can arrive a moment after sign-up: fill it in if the field is still empty.
    useEffect(() => {
        if (customer?.name || customer?.email) setForm(f => ({ ...f, name: f.name || customer.name || "", email: f.email || customer.email || "" }));
    }, [customer?.name, customer?.email]);
    const [spot, setSpot] = useState(null); // the exact delivery spot, if the customer shares it
    const [error, setError] = useState("");
    const [done, setDone] = useState(null);
    const [copied, setCopied] = useState(false);
    const [method, setMethod] = useState("send-mtn"); // send-mtn | send-telecel
    const code = useRef(makeOrderCode());
    const [sent, setSent] = useState(false);
    // While a placed order hasn't been sent on WhatsApp, the cart can't be closed.
    useEffect(() => { onLock?.(Boolean(done) && !sent); }, [done, sent, onLock]);
    useEffect(() => () => onLock?.(false), [onLock]);
    function markSent() {
        setSent(true);
        onSent?.(done.code);
    }

    const update = field => e => setForm({ ...form, [field]: e.target.value });

    function validate() {
        if (!form.name.trim()) return t("Please enter your full name.");
        if (form.phone.replace(/\D/g, "").length < 9) return t("Please enter a valid phone number.");
        if (!form.email.trim()) return t("Please enter your email address, so we can send you your order ticket.");
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return t("Please check your email address.");
        // The area is needed to know where to deliver, and to work out the delivery fee.
        if (form.area.trim().length < 2) return t("Please enter your area or city, so we know where to deliver.");
        return "";
    }

    function whatsappLink(message) {
        return `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
    }

    // The order is placed: shown as done, and saved on this device for "My orders"
    // (main.jsx also tells the shop's server, so the owner gets a new-order alert).
    function finish() {
        const orderCode = code.current;
        const message = orderMessage({ code: orderCode, form, spot, cart, subtotal, method });
        setDone({ code: orderCode, total: subtotal, message, method });
        onComplete({
            code: orderCode,
            at: Date.now(),
            total: subtotal,
            items: cart.map(i => ({ id: i.id, name: i.name, size: i.size || "", qty: i.qty, price: i.price, image: i.image })),
            delivery: { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), area: form.area.trim(), notes: form.notes.trim(), ...(spot ? { spot } : {}) },
            payment: { method },
            message
        });
    }

    function submit(e) {
        e.preventDefault();
        // Stock can run out while the customer is filling in the form.
        const problem = blocked ? t("Something in your cart has run out. Go back to your cart to check it.") : validate();
        setError(problem);
        if (problem) return;
        finish();
    }

    async function copyNumber() {
        try {
            await navigator.clipboard.writeText(sendTo(done?.method).number);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard not available: the number is visible to copy by hand.
        }
    }

    if (done) {
        return (
            <div className="checkout-done">
                <div className="cart-heading">
                    <h2>{t("ORDER PLACED")}</h2>
                    {sent && <button onClick={onClose} aria-label={t("Close")}><X /></button>}
                </div>
                <CheckCircle size={44} strokeWidth={1.5} />
                <h3>{t("Thank you, {name}!", { name: form.name.trim().split(" ")[0] })}</h3>
                <p>{t("Your order number is")} <strong>{done.code}</strong>. {t("To complete it:")}</p>

                <ol className="pay-steps">
                    <li>
                        {t("Send the items total of")} <strong>{money(done.total)}</strong> {t("to our {method} number:", { method: sendTo(done.method).name })}
                        <button type="button" className="pay-number" onClick={copyNumber}>
                            {sendTo(done.method).number} <Copy size={14} /> <span>{copied ? t("Copied") : t("Copy")}</span>
                        </button>
                    </li>
                    <li>{t("Use")} <strong>{done.code}</strong> {t("as the payment reference.")}</li>
                    <li>{t("Forward your order details to us on WhatsApp, so we can clarify your size, delivery fee and delivery time. We confirm your payment here in the app, under My orders.")}</li>
                </ol>

                <NotReached code={done.code} />

                {/* The saved copy of this order updates live (main.jsx checks with the shop), so the
                    spinner turns into "Payment confirmed" here as soon as the owner confirms it. */}
                <PayStatus order={orders.find(o => o.code === done.code) || { paid: false, paymentSent: paidSent }} showConfirmed
                    amount={money(done.total)} number={sendTo(done.method).number}
                    onPaidSent={() => { setPaidSent(true); onPaid?.(done.code); }} />

                <SendOnWhatsApp link={whatsappLink(done.message)} sent={sent} onSent={markSent} onClose={onClose} nudge={nudge} />
            </div>
        );
    }

    return (
        <form className="checkout-form" onSubmit={submit} noValidate>
            <div className="cart-heading">
                <button type="button" onClick={onBack} aria-label={t("Back to cart")}><ArrowLeft /></button>
                <h2>{t("CHECKOUT")}</h2>
                <button type="button" onClick={onClose} aria-label={t("Close")}><X /></button>
            </div>

            <fieldset>
                <legend>{t("DELIVERY DETAILS")}</legend>
                <label>{t("Full name")}<input value={form.name} onChange={update("name")} autoComplete="name" /></label>
                <label>{t("Phone number")}<input value={form.phone} onChange={update("phone")} type="tel" autoComplete="tel" placeholder={t("e.g. 024 123 4567")} /></label>
                <label>{t("Email")}<input value={form.email} onChange={update("email")} type="email" autoComplete="email" inputMode="email" placeholder={t("e.g. ama@gmail.com")} required aria-required="true" /></label>
                <label>{t("Area / City")}<input value={form.area} onChange={update("area")} placeholder={t("e.g. KNUST campus, or East Legon, Accra")} autoComplete="address-level2" required aria-required="true" /></label>
                <DeliverySpot spot={spot} onChange={setSpot} />
                <label>{t("Order notes")} <span>{t("(optional)")}</span><textarea value={form.notes} onChange={update("notes")} rows={2} placeholder={t("Sizes, colours, delivery time...")} /></label>
            </fieldset>

            <fieldset>
                <legend>{t("PAYMENT")}</legend>
                <div className="pay-options" role="radiogroup" aria-label={t("Payment method")}>
                    {Object.entries(SEND).map(([key, s]) => (
                        <label key={key} className={`pay-option ${method === key ? "selected" : ""}`}>
                            <input type="radio" name="pay" value={key} checked={method === key} onChange={() => setMethod(key)} />
                            <span className={`momo-badge momo-${s.badge}`}>{s.short}</span>
                            <div>
                                <strong>{t("Send to {method} number {number}", { method: s.name, number: s.number })}</strong>
                                <small>{t("After you place your order, send the total to this number. We confirm your payment in the app, under My orders.")}</small>
                            </div>
                        </label>
                    ))}
                </div>
            </fieldset>

            <div className="summary">
                {cart.map(item => (
                    <div key={item.key}><span>{item.qty} × {item.name}{item.size ? ` (${item.size})` : ""}</span><span>{money(item.price * item.qty)}</span></div>
                ))}
                <div><span>{t("Delivery")}</span>{isKnust(form.area) ? <span className="free-delivery">{t("FREE · KNUST campus")}</span> : <span>{t("Based on location")}</span>}</div>
                <div className="summary-total"><span>{t("TOTAL")}</span><span>{money(subtotal)}{isKnust(form.area) ? "" : ` ${t("+ delivery")}`}</span></div>
                <p className="free-delivery-note"><span><b>{t("Delivery to KNUST campus is free.")}</b></span></p>
                <p className="summary-note">{t("We deliver nationwide across Ghana. Delivery fee and delivery time vary based on your location, and we'll clarify both with you on WhatsApp.")}</p>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}

            <button className="checkout" type="submit">
                {t("PLACE ORDER")}
            </button>
        </form>
    );
}
