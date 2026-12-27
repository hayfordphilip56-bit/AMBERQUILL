import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, X, CheckCircle, Copy, Smartphone, Loader2, MessageCircle } from "lucide-react";
import { t, isFrench } from "./i18n.jsx";

// Where customers send a GhanaPay payment by hand (the alternative to paying in the shop).
export const payment = {
    method: "GhanaPay",
    number: "0506308033"
};

// Mobile money paid in the shop through Paystack. Only MTN and Telecel.
export const MOMO = {
    mtn: { name: "MTN MoMo", short: "MTN" },
    telecel: { name: "Telecel Cash", short: "Telecel" }
};
export const methodName = m => (MOMO[m] ? MOMO[m].name : payment.method);

const money = n => `GH₵${n.toFixed(2)}`;

// Short code for the order, used as the payment reference so you can match payment to order.
function makeOrderCode() {
    return "AQ-" + Math.random().toString(36).slice(2, 7).toUpperCase();
}

function orderMessage({ code, form, cart, subtotal, method, paid }) {
    return [
        `NEW AMBERQUILL ORDER ${code}`,
        // The message stays in English for the shop; this tells you to reply in French.
        isFrench() ? "Customer's language: French" : null,
        "",
        paid
            ? `Payment: PAID ${money(paid.amount)} with ${methodName(method)} via Paystack (ref ${paid.reference})`
            : `Payment: ${payment.method} to ${payment.number}`,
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
        paid ? "Please confirm my delivery fee and time." : "I will send my GhanaPay payment screenshot here."
    ].filter(l => l !== null).join("\n");
}

// Is Paystack switched on? (Asked once per visit.)
let paystackReady;
function usePaystackReady() {
    const [ready, setReady] = useState(paystackReady ?? null);
    useEffect(() => {
        if (paystackReady !== undefined) return;
        fetch("/api/pay", { cache: "no-store" })
            .then(r => (r.ok ? r.json() : { ready: false }))
            .then(d => { paystackReady = Boolean(d.ready); setReady(paystackReady); })
            .catch(() => setReady(false));
    }, []);
    return ready;
}

const POLL_MS = 4000;
const GIVE_UP_MS = 4 * 60 * 1000;

// The screen while the customer approves the payment on their phone.
function MomoPayment({ start, onPaid, onCancel }) {
    const [stage, setStage] = useState("starting"); // starting | approve | otp | failed
    const [message, setMessage] = useState("");
    const [otp, setOtp] = useState("");
    const [busy, setBusy] = useState(false);
    const ref = useRef(null);
    const began = useRef(Date.now());

    useEffect(() => {
        let live = true;
        (async () => {
            try {
                const res = await fetch("/api/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "charge", ...start }) });
                const data = await res.json().catch(() => ({}));
                if (!live) return;
                if (!res.ok) throw new Error(data.error === "too_many" ? t("Too many tries. Please wait a minute and try again.") : "");
                ref.current = data.reference;
                next(data);
            } catch (err) {
                if (live) { setMessage(err.message || t("The payment couldn't be started. Please try again.")); setStage("failed"); }
            }
        })();
        return () => { live = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function next(data) {
        if (data.status === "success") return check();
        if (data.status === "send_otp") { setMessage(data.message); setStage("otp"); return; }
        if (data.status === "failed") { setMessage(data.message || t("The payment didn't go through.")); setStage("failed"); return; }
        setMessage(data.message);
        setStage("approve"); // pay_offline / pending: the prompt is on their phone
    }

    async function check() {
        if (!ref.current) return false;
        try {
            const res = await fetch(`/api/pay?reference=${encodeURIComponent(ref.current)}`, { cache: "no-store" });
            const data = await res.json();
            if (data.paid) { onPaid({ reference: ref.current, amount: data.amount }); return true; }
            if (["failed", "abandoned", "reversed", "mismatch"].includes(data.status)) {
                setMessage(data.message || t("The payment didn't go through.")); setStage("failed"); return true;
            }
        } catch { /* weak connection: try again on the next round */ }
        return false;
    }

    // While waiting for approval, ask Paystack every few seconds.
    useEffect(() => {
        if (stage !== "approve") return;
        const timer = setInterval(async () => {
            if (await check()) return clearInterval(timer);
            if (Date.now() - began.current > GIVE_UP_MS) {
                clearInterval(timer);
                setMessage(t("We didn't get the payment in time. If money left your wallet, message us on WhatsApp with your order number."));
                setStage("failed");
            }
        }, POLL_MS);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stage]);

    async function sendOtp(e) {
        e.preventDefault();
        if (!otp.trim()) return;
        setBusy(true);
        try {
            const res = await fetch("/api/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "otp", reference: ref.current, otp }) });
            next(await res.json());
        } catch {
            setMessage(t("No internet connection. Please try again."));
        }
        setBusy(false);
    }

    const name = methodName(start.provider);
    return (
        <div className="momo-pay" role="status" aria-live="polite">
            <span className={`momo-badge momo-${start.provider}`}>{MOMO[start.provider].short}</span>
            <p className="momo-amount">{money(start.total)}</p>
            <p className="momo-to">{t("Paying with {method} from {phone}", { method: name, phone: start.phone })}</p>

            {stage === "starting" && <p className="momo-wait"><Loader2 size={18} className="spinning" /> {t("Sending the payment prompt to your phone…")}</p>}

            {stage === "approve" && (
                <>
                    <div className="momo-phone"><Smartphone size={30} strokeWidth={1.4} /></div>
                    <p className="momo-title">{t("Check your phone")}</p>
                    <p className="momo-text">{t("Approve the payment prompt and enter your Mobile Money PIN. This page updates by itself.")}</p>
                    {start.provider === "mtn" && <p className="momo-hint">{t("No prompt? Dial *170#, then My Wallet › My Approvals.")}</p>}
                    {start.provider === "telecel" && <p className="momo-hint">{t("No prompt? Dial *110# and look for your pending approvals.")}</p>}
                    <p className="momo-wait"><Loader2 size={16} className="spinning" /> {t("Waiting for your approval…")}</p>
                </>
            )}

            {stage === "otp" && (
                <form className="momo-otp" onSubmit={sendOtp}>
                    <p className="momo-text">{message || t("Enter the code sent to your phone.")}</p>
                    <input value={otp} onChange={e => setOtp(e.target.value)} inputMode="numeric" autoComplete="one-time-code" aria-label={t("Code")} autoFocus />
                    <button className="checkout" disabled={busy}>{busy ? t("PLEASE WAIT…") : t("CONFIRM")}</button>
                </form>
            )}

            {stage === "failed" && (
                <>
                    <p className="form-error" role="alert">{message}</p>
                    <button className="checkout" onClick={() => onCancel("retry")}>{t("TRY AGAIN")}</button>
                    <button className="text-button" onClick={() => onCancel("ghanapay")}>{t("Send to the GhanaPay number instead")}</button>
                </>
            )}

            {stage !== "failed" && <button className="text-button" onClick={() => onCancel("retry")}>{t("CANCEL")}</button>}
        </div>
    );
}

// The last step of every order: it isn't finished until the customer sends it to us on WhatsApp.
// Until they tap the button, the order screen can't be closed.
function SendOnWhatsApp({ link, sent, onSent, onClose, nudge }) {
    if (!sent) {
        return (
            <div className={`send-gate ${nudge ? "nudge" : ""}`} key={nudge}>
                <p className="send-gate-note"><b>{t("One last step:")}</b> {t("your order isn't complete until you send it to us on WhatsApp.")}</p>
                <a className="checkout send-gate-btn" href={link} target="_blank" rel="noopener noreferrer" onClick={onSent}>
                    <MessageCircle size={17} /> {t("SEND ORDER ON WHATSAPP")}
                </a>
            </div>
        );
    }
    return (
        <div className="send-gate done">
            <p className="send-gate-ok"><CheckCircle size={15} /> {t("WhatsApp opened with your order. Make sure you tap send there.")}</p>
            <a className="text-button" href={link} target="_blank" rel="noopener noreferrer">{t("OPEN WHATSAPP AGAIN")}</a>
            <button className="checkout" onClick={onClose}>{t("CONTINUE SHOPPING")}</button>
        </div>
    );
}

export default function Checkout({ customer, cart, subtotal, whatsapp, onBack, onClose, onComplete, onSent, onLock, nudge }) {
    // Signed-in customers get their name and email filled in.
    const [form, setForm] = useState({ name: customer?.name || "", phone: "", email: customer?.email || "", address: "", area: "", notes: "" });
    // The name can arrive a moment after sign-up: fill it in if the field is still empty.
    useEffect(() => {
        if (customer?.name || customer?.email) setForm(f => ({ ...f, name: f.name || customer.name || "", email: f.email || customer.email || "" }));
    }, [customer?.name, customer?.email]);
    const [error, setError] = useState("");
    const [done, setDone] = useState(null);
    const [copied, setCopied] = useState(false);
    const paystack = usePaystackReady();
    const [method, setMethod] = useState("mtn"); // mtn | telecel | ghanapay
    const [momoPhone, setMomoPhone] = useState("");
    const [paying, setPaying] = useState(null); // the mobile money payment in progress
    const code = useRef(makeOrderCode());
    const [sent, setSent] = useState(false);
    // While a placed order hasn't been sent on WhatsApp, the cart can't be closed.
    useEffect(() => { onLock?.(Boolean(done) && !sent); }, [done, sent, onLock]);
    useEffect(() => () => onLock?.(false), [onLock]);
    function markSent() {
        setSent(true);
        onSent?.(done.code);
    }
    // Paystack not switched on: GhanaPay is the only way to pay.
    const chosen = paystack ? method : "ghanapay";
    const online = chosen !== "ghanapay";

    const update = field => e => setForm({ ...form, [field]: e.target.value });

    function validate() {
        if (!form.name.trim()) return t("Please enter your full name.");
        if (form.phone.replace(/\D/g, "").length < 9) return t("Please enter a valid phone number.");
        if (!form.address.trim()) return t("Please enter your delivery address.");
        if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return t("Please check your email address.");
        if (online && !form.email.trim()) return t("Please add your email. Paystack sends your receipt there.");
        if (online && (momoPhone || form.phone).replace(/\D/g, "").length < 9) return t("Please enter the Mobile Money number to pay from.");
        return "";
    }

    function whatsappLink(message) {
        return `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
    }

    // The order is placed: shown as done, and saved on this device for "My orders"
    // (never sent anywhere except the WhatsApp message itself).
    function finish(paid) {
        const orderCode = code.current;
        const message = orderMessage({ code: orderCode, form, cart, subtotal, method: chosen, paid });
        setDone({ code: orderCode, total: subtotal, message, paid, method: chosen });
        onComplete({
            code: orderCode,
            at: Date.now(),
            total: subtotal,
            items: cart.map(i => ({ id: i.id, name: i.name, size: i.size || "", qty: i.qty, price: i.price, image: i.image })),
            delivery: { name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), area: form.area.trim(), notes: form.notes.trim() },
            payment: paid ? { method: chosen, reference: paid.reference, amount: paid.amount, paid: true } : { method: "ghanapay" },
            message
        });
    }

    function submit(e) {
        e.preventDefault();
        const problem = validate();
        setError(problem);
        if (problem) return;
        if (!online) return finish(null);
        setPaying({
            code: code.current,
            provider: chosen,
            phone: (momoPhone || form.phone).trim(),
            email: form.email.trim(),
            total: subtotal,
            items: cart.map(i => ({ id: i.id, size: i.size || "", qty: i.qty }))
        });
    }

    function stopPaying(next) {
        setPaying(null);
        code.current = makeOrderCode(); // a fresh reference for the next try
        if (next === "ghanapay") setMethod("ghanapay");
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

    if (paying && !done) {
        return (
            <div className="checkout-form">
                <div className="cart-heading">
                    <button type="button" onClick={() => stopPaying("retry")} aria-label={t("Back")}><ArrowLeft /></button>
                    <h2>{t("PAYMENT")}</h2>
                    <button type="button" onClick={onClose} aria-label={t("Close")}><X /></button>
                </div>
                <MomoPayment start={paying} onPaid={finish} onCancel={stopPaying} />
            </div>
        );
    }

    if (done?.paid) {
        return (
            <div className="checkout-done">
                <div className="cart-heading">
                    <h2>{t("PAYMENT RECEIVED")}</h2>
                    {sent && <button onClick={onClose} aria-label={t("Close")}><X /></button>}
                </div>
                <CheckCircle size={44} strokeWidth={1.5} />
                <h3>{t("Thank you, {name}!", { name: form.name.trim().split(" ")[0] })}</h3>
                <p>{t("You paid {amount} with {method}. Your order number is", { amount: money(done.paid.amount || done.total), method: methodName(done.method) })} <strong>{done.code}</strong>.</p>
                <p className="momo-ref">{t("Paystack reference")}: {done.paid.reference}</p>
                <p>{t("Last step: send us your order on WhatsApp so we can confirm your delivery fee and delivery time.")}</p>
                <SendOnWhatsApp link={whatsappLink(done.message)} sent={sent} onSent={markSent} onClose={onClose} nudge={nudge} />
            </div>
        );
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
                        {t("Send the items total of")} <strong>{money(done.total)}</strong> {t("to the GhanaPay number:")}
                        <button type="button" className="pay-number" onClick={copyNumber}>
                            {payment.number} <Copy size={14} /> <span>{copied ? t("Copied") : t("Copy")}</span>
                        </button>
                    </li>
                    <li>{t("Use")} <strong>{done.code}</strong> {t("as the payment reference.")}</li>
                    <li>{t("Send us your order and a screenshot of the payment on WhatsApp. We'll confirm your delivery fee and delivery time there, based on your location.")}</li>
                </ol>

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
                <label>{t("Email")} {!online && <span>{t("(optional)")}</span>}<input value={form.email} onChange={update("email")} type="email" autoComplete="email" /></label>
                <label>{t("Delivery address")}<input value={form.address} onChange={update("address")} autoComplete="street-address" placeholder={t("House number, street, landmark")} /></label>
                <label>{t("Area / City")}<input value={form.area} onChange={update("area")} placeholder={t("e.g. East Legon, Accra")} /></label>
                <label>{t("Order notes")} <span>{t("(optional)")}</span><textarea value={form.notes} onChange={update("notes")} rows={2} placeholder={t("Sizes, colours, delivery time...")} /></label>
            </fieldset>

            <fieldset>
                <legend>{t("PAYMENT")}</legend>
                <div className="pay-options" role="radiogroup" aria-label={t("Payment method")}>
                    {paystack && Object.entries(MOMO).map(([key, m]) => (
                        <label key={key} className={`pay-option ${chosen === key ? "selected" : ""}`}>
                            <input type="radio" name="pay" value={key} checked={chosen === key} onChange={() => setMethod(key)} />
                            <span className={`momo-badge momo-${key}`}>{m.short}</span>
                            <div>
                                <strong>{m.name}</strong>
                                <small>{t("Pay now in the shop with Paystack. You approve it on your phone with your PIN.")}</small>
                            </div>
                        </label>
                    ))}
                    <label className={`pay-option ${chosen === "ghanapay" ? "selected" : ""}`}>
                        <input type="radio" name="pay" value="ghanapay" checked={chosen === "ghanapay"} onChange={() => setMethod("ghanapay")} />
                        <span className="momo-badge momo-ghanapay">GhanaPay</span>
                        <div>
                            <strong>{t("Send to GhanaPay number {number}", { number: payment.number })}</strong>
                            <small>{t("After you place your order, send the total to this number and share the screenshot with us on WhatsApp.")}</small>
                        </div>
                    </label>
                </div>
                {online && (
                    <label className="momo-number">{t("{method} number to pay from", { method: methodName(chosen) })}
                        <input value={momoPhone} onChange={e => setMomoPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder={form.phone || t("e.g. 024 123 4567")} />
                        <small>{t("Leave empty to use your phone number above.")}</small>
                    </label>
                )}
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

            <button className="checkout" type="submit">
                {online ? t("PAY {amount} WITH {method}", { amount: money(subtotal), method: MOMO[chosen].short.toUpperCase() }) : t("PLACE ORDER")}
            </button>
            {online && <p className="pay-after">{t("Delivery is paid separately once we confirm the fee on WhatsApp.")}</p>}
        </form>
    );
}
