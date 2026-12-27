import React, { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { t, getLang } from "./i18n.jsx";

// Lets a customer switch the shop's notifications (new drops, restocks, offers) on or off on this phone.
// The phone's browser gives us a "subscription" that we keep in /api/push; the owner sends from #admin.

export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const isApp = () => window.navigator.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
export const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// The server's public key, as the bytes the browser wants.
export function keyBytes(base64) {
    const pad = "=".repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
}

let publicKey; // fetched once per visit
export async function getPublicKey() {
    if (publicKey !== undefined) return publicKey;
    try {
        const res = await fetch("/api/push", { cache: "no-store" });
        publicKey = res.ok ? (await res.json()).publicKey || null : null;
    } catch { publicKey = null; }
    return publicKey;
}

async function currentSubscription() {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
}

// "hidden" (the shop hasn't switched notifications on yet) | "unsupported" | "install" (iPhone: add to
// Home Screen first) | "blocked" | "off" | "on" | "busy"
export function useNotifications() {
    const [state, setState] = useState("busy");
    const [error, setError] = useState("");

    useEffect(() => {
        let live = true;
        (async () => {
            const key = await getPublicKey();
            let next;
            if (!key) next = "hidden";
            else if (!supported()) next = isIos() && !isApp() ? "install" : "unsupported";
            else if (Notification.permission === "denied") next = "blocked";
            else next = (await currentSubscription().catch(() => null)) ? "on" : "off";
            if (live) setState(next);
        })();
        return () => { live = false; };
    }, []);

    async function turnOn() {
        setError("");
        setState("busy");
        try {
            const permission = await Notification.requestPermission();
            if (permission !== "granted") { setState(permission === "denied" ? "blocked" : "off"); return; }
            const reg = await navigator.serviceWorker.ready;
            const sub = (await reg.pushManager.getSubscription()) ||
                await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(await getPublicKey()) });
            const res = await fetch("/api/push", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ subscription: sub.toJSON(), lang: getLang() })
            });
            if (!res.ok) throw new Error();
            setState("on");
        } catch {
            setError(t("Couldn't switch notifications on. Please check your internet and try again."));
            setState("off");
        }
    }

    async function turnOff() {
        setError("");
        setState("busy");
        try {
            const sub = await currentSubscription();
            if (sub) {
                fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
                await sub.unsubscribe();
            }
        } catch { /* already off */ }
        setState("off");
    }

    return { state, error, turnOn, turnOff };
}

const NOTES = {
    on: "On · new drops, restocks and offers",
    off: "Get new drops, restocks and offers",
    busy: "Checking…",
    blocked: "Blocked in your browser settings. Allow notifications for this site there, then come back.",
    install: "On iPhone, add AMBERQUILL to your Home Screen first, then switch them on in the app.",
    unsupported: "This browser can't show notifications. Try Chrome, Edge, Firefox or Safari."
};

// The on/off switch, used on the account page and in the menu.
export function NotificationSwitch({ variant = "row", onHelp }) {
    const { state, error, turnOn, turnOff } = useNotifications();
    if (state === "hidden") return null;
    const on = state === "on";
    const canToggle = state === "on" || state === "off";
    const Icon = on ? Bell : BellOff;

    const toggle = (
        <button type="button" role="switch" aria-checked={on} aria-label={t("Notifications")}
            className={`notify-switch ${on ? "on" : ""}`} disabled={!canToggle}
            onClick={() => (on ? turnOff() : turnOn())}>
            <span />
        </button>
    );

    if (variant === "menu") {
        return (
            <div className="menu-notify">
                <span>{t("NOTIFICATIONS")}</span>
                {canToggle || state === "busy" ? toggle : <small>{t(NOTES[state])}</small>}
            </div>
        );
    }

    return (
        <li className="acct-row acct-notify">
            <div className="acct-lang-inner">
                <span className="acct-row-icon"><Icon size={19} strokeWidth={1.7} /></span>
                <span className="acct-row-text">
                    <b>{t("Notifications")}</b>
                    <small>{t(NOTES[state])}{state === "install" && onHelp && <> <a href="#help" onClick={onHelp}>{t("How?")}</a></>}</small>
                    {error && <small className="notify-error" role="alert">{error}</small>}
                </span>
                {(canToggle || state === "busy") && toggle}
            </div>
        </li>
    );
}
