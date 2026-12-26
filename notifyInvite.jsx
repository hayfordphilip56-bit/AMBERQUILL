import React, { useEffect, useState } from "react";
import { Bell, X, Check } from "lucide-react";
import { t } from "./i18n.jsx";
import { useNotifications } from "./notify.jsx";

// A one-time card inviting the customer to switch notifications on. It appears after about 45 seconds
// of browsing, or right after they place an order, and never again once they answer (either way).
// Skipped where notifications can't be switched on from here (iPhone outside the Home Screen app,
// blocked, unsupported) and when another one-time card (the app rating) was already shown this visit.
const ASKED = "amberquill-notify-asked";
const PROMPTED = "amberquill-prompted"; // sessionStorage: one invite card per visit
const BROWSE_MS = 45000;

const already = () => {
    try { return Boolean(localStorage.getItem(ASKED)); } catch { return true; }
};
const promptedThisVisit = () => {
    try { return sessionStorage.getItem(PROMPTED) === "1"; } catch { return false; }
};
const humanChecked = () => {
    try { return Boolean(localStorage.getItem("amberquill-human")); } catch { return true; }
};

export default function NotifyInvite({ ordered, paused }) {
    const { state, turnOn } = useNotifications();
    const [due, setDue] = useState(false);
    const [show, setShow] = useState(false);
    const [done, setDone] = useState(false);

    // Due after a while of browsing…
    useEffect(() => {
        if (already()) return;
        const timer = setTimeout(() => setDue(true), BROWSE_MS);
        return () => clearTimeout(timer);
    }, []);
    // …or straight after an order.
    useEffect(() => { if (ordered) setDue(true); }, [ordered]);

    // Show once it's due, nothing else is open, and notifications can be switched on here.
    useEffect(() => {
        if (!due || paused || show || done || state !== "off" || already() || !humanChecked()) return;
        if (promptedThisVisit() && !ordered) return;
        const timer = setTimeout(() => {
            try { sessionStorage.setItem(PROMPTED, "1"); } catch { /* ignore */ }
            setShow(true);
        }, ordered ? 1200 : 0);
        return () => clearTimeout(timer);
    }, [due, paused, show, done, state, ordered]);

    function answer() {
        try { localStorage.setItem(ASKED, String(Date.now())); } catch { /* ignore */ }
    }

    async function yes() {
        answer();
        await turnOn();
        setDone(true);
        setTimeout(() => setShow(false), 2200);
    }

    function no() {
        answer();
        setShow(false);
    }

    if (!show) return null;

    if (done) {
        const on = state === "on";
        return (
            <div className="notify-invite" role="status">
                <span className="notify-invite-icon">{on ? <Check size={20} /> : <Bell size={20} />}</span>
                <p className="notify-invite-title">{on ? t("You're in!") : t("No problem")}</p>
                <p className="notify-invite-sub">{on ? t("We'll let you know about new drops, restocks and offers.") : t("You can switch notifications on any time from your Account page.")}</p>
            </div>
        );
    }

    return (
        <div className="notify-invite" role="dialog" aria-labelledby="notify-invite-title">
            <button className="rate-close" onClick={no} aria-label={t("Not now")}><X size={16} /></button>
            <span className="notify-invite-icon"><Bell size={20} /></span>
            <p className="notify-invite-title" id="notify-invite-title">{t("Never miss a drop")}</p>
            <p className="notify-invite-sub">{t("Get a notification when new pieces land, sizes come back in stock, or there's an offer.")}</p>
            <div className="notify-invite-actions">
                <button className="checkout" onClick={yes} disabled={state === "busy"}>{state === "busy" ? t("PLEASE WAIT…") : t("TURN ON NOTIFICATIONS")}</button>
                <button className="text-button" onClick={no}>{t("Not now")}</button>
            </div>
        </div>
    );
}
