import React from "react";
import { CheckCircle2 } from "lucide-react";
import { t } from "./i18n.jsx";

// Under an unpaid order: "I've sent the payment", then a small "Confirming payment…" spinner
// until the owner confirms the payment in the dashboard (then the order shows "Payment confirmed").
export const awaitingConfirmation = order => !order.paid && Boolean(order.paymentSent || order.customerPaid);

export default function PayStatus({ order, amount, number, onPaidSent, showConfirmed = false }) {
    if (order.paid) {
        if (!showConfirmed) return null;
        return (
            <div className="pay-confirmed" role="status" aria-live="polite">
                <CheckCircle2 size={22} />
                <div>
                    <b>{t("Payment confirmed")} <span className="pay-party" aria-hidden="true">🎉</span></b>
                    <small>{t("We're getting your order ready, and we'll contact you on WhatsApp if anything needs clarifying.")}</small>
                </div>
            </div>
        );
    }
    if (awaitingConfirmation(order)) {
        return (
            <div className="pay-confirming" role="status" aria-live="polite">
                <span className="pay-spinner" aria-hidden="true" />
                <div>
                    <b>{t("Confirming payment…")}</b>
                    <small>{t("We'll show it here as soon as AMBERQUILL confirms your payment.")}</small>
                </div>
            </div>
        );
    }
    function sent() {
        if (window.confirm(t("Have you sent {amount} to {number}?", { amount, number }))) onPaidSent();
    }
    return (
        <button type="button" className="pay-sent-btn" onClick={sent}>
            <CheckCircle2 size={16} /> {t("I'VE SENT THE PAYMENT")}
        </button>
    );
}
