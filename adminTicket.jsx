import React, { useState } from "react";
import { Mail, Copy, Ticket } from "lucide-react";
import { sendTo } from "./checkout.jsx";
import { isKnust } from "./delivery.js";

// The order ticket in the owner dashboard: a summary of one order that the owner can email to the
// customer. "Email ticket" opens the owner's own email app with the ticket ready, addressed to the
// customer; the owner taps Send there. The ticket is written in the language the customer shopped in.

const SHOP = "https://amberquill.vercel.app";
const WHATSAPP = "+233 59 543 3177";
const money = n => `GH₵${Number(n || 0).toFixed(2)}`;
const STAGE_NAMES = {
    en: { received: "Order received", processing: "Processing", delivery: "On delivery", delivered: "Delivered" },
    fr: { received: "Commande reçue", processing: "En préparation", delivery: "En livraison", delivered: "Livrée" }
};
const stageOf = o => (STAGE_NAMES.en[o.stage] ? o.stage : o.done ? "delivered" : "received");
export const PHASES = ["received", "processing", "delivery", "delivered"];
// When the order reached a phase (received = when it was placed), or null if it hasn't yet.
export const reachedAt = (order, phase) => {
    if (PHASES.indexOf(phase) > PHASES.indexOf(stageOf(order))) return null;
    return phase === "received" ? order.at : order.stageAt?.[phase] || order.at;
};
// One email per phase: what the subject and first lines say.
const PHASE_TEXT = {
    en: {
        received: { subject: c => `We've received your AMBERQUILL order ${c}`, intro: "Thank you! We've received your order. Here is your order ticket." },
        processing: { subject: c => `Your AMBERQUILL order ${c} is being prepared`, intro: "Good news: we're now preparing your order. Here is your updated order ticket." },
        delivery: { subject: c => `Your AMBERQUILL order ${c} is on its way`, intro: "Your order is on its way to you. Here is your updated order ticket." },
        delivered: { subject: c => `Your AMBERQUILL order ${c} has been delivered`, intro: "Your order has been delivered. We hope you love it! Here is your final order ticket." }
    },
    fr: {
        received: { subject: c => `Nous avons bien reçu votre commande AMBERQUILL ${c}`, intro: "Merci ! Nous avons bien reçu votre commande. Voici votre ticket de commande." },
        processing: { subject: c => `Votre commande AMBERQUILL ${c} est en préparation`, intro: "Bonne nouvelle : nous préparons votre commande. Voici votre ticket mis à jour." },
        delivery: { subject: c => `Votre commande AMBERQUILL ${c} est en route`, intro: "Votre commande est en route vers vous. Voici votre ticket mis à jour." },
        delivered: { subject: c => `Votre commande AMBERQUILL ${c} a été livrée`, intro: "Votre commande a été livrée. Nous espérons qu'elle vous plaira ! Voici votre ticket final." }
    }
};

export function ticketFor(order, phase = stageOf(order)) {
    const fr = order.lang === "fr";
    const loc = fr ? "fr-FR" : "en-GB";
    const date = at => new Date(at).toLocaleString(loc, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const pay = sendTo(order.method);
    const free = isKnust(order.area);
    const L = fr ? {
        title: "TICKET DE COMMANDE AMBERQUILL", order: "Commande", date: "Date", customer: "Client", phone: "Téléphone", email: "E-mail",
        to: "Livraison à", items: "Articles", size: "Taille", total: "Total des articles", delivery: "Livraison",
        free: "GRATUITE (campus KNUST)", fee: "frais et délai précisés selon votre lieu", payment: "Paiement",
        paid: d => `reçu le ${d}`, unpaid: "en attente", status: "Statut", ref: "Référence de paiement",
        thanks: "Merci d'avoir choisi AMBERQUILL !", track: `Suivez votre commande dans Mes commandes : ${SHOP}/#orders`,
        help: `Une question ? Répondez à cet e-mail ou écrivez-nous sur WhatsApp au ${WHATSAPP}.`,
        subject: `Votre ticket de commande AMBERQUILL ${order.code}`, hello: `Bonjour ${String(order.name || "").split(" ")[0]},`,
        intro: "Voici le ticket de votre commande."
    } : {
        title: "AMBERQUILL ORDER TICKET", order: "Order", date: "Date", customer: "Customer", phone: "Phone", email: "Email",
        to: "Delivery to", items: "Items", size: "Size", total: "Items total", delivery: "Delivery",
        free: "FREE (KNUST campus)", fee: "fee and time clarified based on your location", payment: "Payment",
        paid: d => `received ${d}`, unpaid: "awaiting payment", status: "Status", ref: "Payment reference",
        thanks: "Thank you for shopping with AMBERQUILL!", track: `Track your order any time under My orders: ${SHOP}/#orders`,
        help: `Questions? Reply to this email or WhatsApp us on ${WHATSAPP}.`,
        subject: `Your AMBERQUILL order ticket ${order.code}`, hello: `Hi ${String(order.name || "").split(" ")[0]},`,
        intro: "Here is the ticket for your order."
    };
    const lines = (order.items || []).map(i => `- ${i.qty} × ${i.name}${i.size ? ` (${L.size} ${i.size})` : ""}: ${money(i.price * i.qty)}`);
    const rows = {
        order: order.code,
        date: date(order.at),
        customer: order.name,
        phone: order.phone,
        email: order.email || "",
        to: order.area || "",
        delivery: free ? L.free : L.fee,
        payment: `${pay.name} (${pay.number}), ${order.paid ? L.paid(date(order.paidAt || order.at)) : L.unpaid}`,
        status: `${STAGE_NAMES[fr ? "fr" : "en"][phase]}${reachedAt(order, phase) ? ` (${date(reachedAt(order, phase))})` : ""}`
    };
    const P = PHASE_TEXT[fr ? "fr" : "en"][phase];
    L.subject = P.subject(order.code);
    L.intro = P.intro;
    L.title = `${L.title} · ${STAGE_NAMES[fr ? "fr" : "en"][phase].toUpperCase()}`;
    const body = [
        L.hello, "", L.intro, "",
        `=== ${L.title} ===`,
        `${L.order}: ${rows.order}`,
        `${L.date}: ${rows.date}`,
        "",
        `${L.customer}: ${rows.customer}`,
        `${L.phone}: ${rows.phone}`,
        rows.email ? `${L.email}: ${rows.email}` : null,
        rows.to ? `${L.to}: ${rows.to}` : null,
        "",
        `${L.items}:`,
        ...lines,
        `${L.total}: ${money(order.total)}`,
        `${L.delivery}: ${rows.delivery}`,
        "",
        `${L.payment}: ${rows.payment}`,
        order.paid ? null : `${L.ref}: ${order.code}`,
        `${L.status}: ${rows.status}`,
        "",
        L.thanks,
        L.track,
        L.help
    ].filter(l => l !== null).join("\n");
    return { subject: L.subject, body, rows, free, fr, phase };
}

const PHASE_LABELS = { received: "Received", processing: "Processing", delivery: "On delivery", delivered: "Delivered" };
// Tickets already emailed, per phase ({ received: time, … }); an older single "ticket emailed" counts as Received.
export const ticketsSent = order => ({ ...(order.ticketSentAt && !order.ticketsSent ? { received: order.ticketSentAt } : {}), ...(order.ticketsSent || {}) });

export function TicketPanel({ order, onEmailed }) {
    const [copied, setCopied] = useState(false);
    const [phase, setPhase] = useState(() => stageOf(order));
    const sentList = ticketsSent(order);
    const ticket = ticketFor(order, reachedAt(order, phase) ? phase : stageOf(order));
    const email = String(order.email || "").trim();
    const href = email ? `mailto:${email}?subject=${encodeURIComponent(ticket.subject)}&body=${encodeURIComponent(ticket.body)}` : null;
    const when = at => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

    async function copy() {
        try { await navigator.clipboard.writeText(ticket.body); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
    }

    return (
        <div className="ord-ticket">
            <p className="adm-label ord-ticket-pick">EMAIL TICKET FOR EACH PHASE</p>
            <div className="ord-ticket-phases" role="tablist" aria-label="Ticket phase">
                {PHASES.map(p => {
                    const reached = Boolean(reachedAt(order, p));
                    return (
                        <button key={p} type="button" role="tab" aria-selected={ticket.phase === p} disabled={!reached}
                            className={`ord-phase ${ticket.phase === p ? "on" : ""} ${sentList[p] ? "sent" : ""}`} onClick={() => setPhase(p)}>
                            <span>{PHASE_LABELS[p]}</span>
                            <small>{!reached ? "Not reached yet" : sentList[p] ? `✓ Emailed ${when(sentList[p])}` : "Not emailed"}</small>
                        </button>
                    );
                })}
            </div>
            <div className="ord-ticket-card">
                <div className="ord-ticket-head">
                    <Ticket size={16} /> <b>{PHASE_LABELS[ticket.phase].toUpperCase()} TICKET</b> <span>{order.code}</span>
                </div>
                <p className="ord-ticket-subject">“{ticket.subject}”</p>
                <dl>
                    <dt>Date</dt><dd>{ticket.rows.date}</dd>
                    <dt>Customer</dt><dd>{order.name}</dd>
                    <dt>Phone</dt><dd>{order.phone}</dd>
                    <dt>Email</dt><dd>{email || <i>none</i>}</dd>
                    <dt>Delivery to</dt><dd>{order.area || "–"}</dd>
                </dl>
                <ul className="ord-ticket-items">
                    {(order.items || []).map((i, n) => <li key={n}><span>{i.qty} × {i.name}{i.size ? ` (${i.size})` : ""}</span><span>{money(i.price * i.qty)}</span></li>)}
                    <li className="ord-ticket-total"><span>Items total</span><span>{money(order.total)}</span></li>
                    <li><span>Delivery</span><span>{ticket.free ? "FREE (KNUST)" : "based on location"}</span></li>
                </ul>
                <dl>
                    <dt>Payment</dt><dd>{ticket.rows.payment}</dd>
                    <dt>Status</dt><dd>{ticket.rows.status}</dd>
                </dl>
                <p className="ord-ticket-lang">Written in {ticket.fr ? "French" : "English"}, the language the customer shopped in.</p>
            </div>

            {href ? (
                <a className="ord-ticket-send" href={href} onClick={() => onEmailed(order, ticket.phase)}>
                    <Mail size={16} /> <span>{sentList[ticket.phase] ? "EMAIL AGAIN" : "EMAIL"} {PHASE_LABELS[ticket.phase].toUpperCase()} TICKET<small>{email}</small></span>
                </a>
            ) : (
                <p className="adm-muted">This order has no email address (it was placed before email was required). Copy the ticket and send it on WhatsApp instead.</p>
            )}
            <div className="ord-ticket-foot">
                <button type="button" className="ord-link" onClick={copy}><Copy size={13} /> {copied ? "Copied" : "Copy ticket"}</button>
                {sentList[ticket.phase] ? <span className="adm-muted">{PHASE_LABELS[ticket.phase]} ticket emailed {when(sentList[ticket.phase])}</span> : href ? <span className="adm-muted">Opens your email app with the ticket ready. Tap Send there.</span> : null}
            </div>
        </div>
    );
}
