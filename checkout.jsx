import React, { useEffect, useState } from "react";
import { ArrowLeft, X, CheckCircle, Copy } from "lucide-react";
import { t, isFrench } from "./i18n.jsx";

// Where customers send their payment.
export const payment = {
    method: "GhanaPay",
    number: "0506308033"
};

const money = n => `GH₵${n.toFixed(2)}`;

// Short code the customer puts in the GhanaPay reference, so you can match payment to order.
function makeOrderCode() {
    return "AQ-" + Math.random().toString(36).slice(2, 7).toUpperCase();
}

function orderMessage({ code, form, cart, subtotal }) {
    return [
        `NEW AMBERQUILL ORDER ${code}`,
        // The message stays in English for the shop; this tells you to reply in French.
        isFrench() ? "Customer's language: French" : null,
        "",
        `Payment: ${payment.method} to ${payment.number}`,
        "",
        `Name: ${form.name}`,
        `Phone: ${form.phone}`,
        form.email ? `Email: ${form.email}` : null,
        `Address: ${form.address}`,
        form.area ? `Area/City: ${form.area}` : null,
        "",
        "Items:",
        ...cart.map(i => `- ${i.qty} x ${i.name}${i.size ? ` (Size ${i.size})` : ""} = ${money(i.price * i.qty)}`),
        "",
        `Items total: ${money(subtotal)}`,
        "Delivery: fee and time to be confirmed based on location",
        ...(form.notes ? ["", `Notes: ${form.notes}`] : []),
        "",
        "I will send my GhanaPay payment screenshot here."
    ].filter(l => l !== null).join("\n");
}

export default function Checkout({ customer, cart, subtotal, whatsapp, onBack, onClose, onComplete }) {
    // Signed-in customers get their name and email filled in.
    const [form, setForm] = useState({ name: customer?.name || "", phone: "", email: customer?.email || "", address: "", area: "", notes: "" });
    // The name can arrive a moment after sign-up: fill it in if the field is still empty.
    useEffect(() => {
        if (customer?.name || customer?.email) setForm(f => ({ ...f, name: f.name || customer.name || "", email: f.email || customer.email || "" }));
    }, [customer?.name, customer?.email]);
    const [error, setError] = useState("");
    const [done, setDone] = useState(null);
    const [copied, setCopied] = useState(false);

    const update = field => e => setForm({ ...form, [field]: e.target.value });

    function validate() {
        if (!form.name.trim()) return t("Please enter your full name.");
        if (form.phone.replace(/\D/g, "").length < 9) return t("Please enter a valid phone number.");
        if (!form.address.trim()) return t("Please enter your delivery address.");
        if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return t("Please check your email address.");
        return "";
    }

    function whatsappLink(message) {
        return `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
    }

    function submit(e) {
        e.preventDefault();
        const problem = validate();
        setError(problem);
        if (problem) return;

        const code = makeOrderCode();
        const message = orderMessage({ code, form, cart, subtotal });
        setDone({ code, total: subtotal, message });
        // Saved on this device for "My orders" (never sent anywhere except the WhatsApp message itself).
        onComplete({
            code,
            at: Date.now(),
            total: subtotal,
            items: cart.map(i => ({ id: i.id, name: i.name, size: i.size || "", qty: i.qty, price: i.price, image: i.image })),
            delivery: { name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), area: form.area.trim(), notes: form.notes.trim() },
            message
        });
    }

    async function copyNumber() {
        try {
            await navigator.clipboard.writeText(payment.number);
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
                    <button onClick={onClose} aria-label={t("Close")}><X /></button>
                </div>
                <CheckCircle size={44} strokeWidth={1.5} />
                <h3>{t("Thank you, {name}!", { name: form.name.trim().split(" ")[0] })}</h3>
                <p>{t("Your order number is")} <strong>{done.code}</strong>. {t("To complete it:")}</p>

                <ol className="pay-steps">
                    <li>
                        {t("Send the items total of")} <strong>{money(done.total)}</strong> {t("with")} <strong>{payment.method}</strong> {t("to:")}
                        <button type="button" className="pay-number" onClick={copyNumber}>
                            {payment.number} <Copy size={14} /> <span>{copied ? t("Copied") : t("Copy")}</span>
                        </button>
                    </li>
                    <li>{t("Use")} <strong>{done.code}</strong> {t("as the payment reference.")}</li>
                    <li>{t("Send us your order and a screenshot of the payment on WhatsApp. We'll confirm your delivery fee and delivery time there, based on your location.")}</li>
                </ol>

                <a className="checkout" href={whatsappLink(done.message)} target="_blank" rel="noopener noreferrer">
                    {t("SEND ORDER ON WHATSAPP")}
                </a>
                <button className="text-button" onClick={onClose}>{t("CONTINUE SHOPPING")}</button>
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
                <label>{t("Email")} <span>{t("(optional)")}</span><input value={form.email} onChange={update("email")} type="email" autoComplete="email" /></label>
                <label>{t("Delivery address")}<input value={form.address} onChange={update("address")} autoComplete="street-address" placeholder={t("House number, street, landmark")} /></label>
                <label>{t("Area / City")}<input value={form.area} onChange={update("area")} placeholder={t("e.g. East Legon, Accra")} /></label>
                <label>{t("Order notes")} <span>{t("(optional)")}</span><textarea value={form.notes} onChange={update("notes")} rows={2} placeholder={t("Sizes, colours, delivery time...")} /></label>
            </fieldset>

            <fieldset>
                <legend>{t("PAYMENT")}</legend>
                <div className="pay-option selected">
                    <div>
                        <strong>{payment.method}</strong>
                        <small>{t("After you place your order, send the total to {method} number {number} and share the screenshot with us on WhatsApp.", { method: payment.method, number: payment.number })}</small>
                    </div>
                </div>
            </fieldset>

            <div className="summary">
                {cart.map(item => (
                    <div key={item.key}><span>{item.qty} × {item.name}{item.size ? ` (${item.size})` : ""}</span><span>{money(item.price * item.qty)}</span></div>
                ))}
                <div><span>{t("Delivery")}</span><span>{t("Based on location")}</span></div>
                <div className="summary-total"><span>{t("TOTAL")}</span><span>{money(subtotal)} {t("+ delivery")}</span></div>
                <p className="summary-note">{t("We deliver nationwide across Ghana. Delivery fee and delivery time vary based on your location, and we'll confirm both on WhatsApp.")}</p>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}

            <button className="checkout" type="submit">{t("PLACE ORDER")}</button>
        </form>
    );
}
