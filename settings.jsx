import React, { useEffect, useState } from "react";
import { X, Bell, BellOff } from "lucide-react";

// Settings → Notifications. The phone's "Allow notifications?" question is only shown
// when the customer turns this switch on themselves — never on its own.

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

function keyToBytes(base64) {
    const pad = "=".repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
}

const BLOCKED = "Notifications are blocked for this site. To allow them, open your phone or browser settings for amberquill.vercel.app and switch Notifications on, then try again.";

async function currentSubscription() {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
}

export default function SettingsPanel({ onClose }) {
    const [on, setOn] = useState(false);
    const [busy, setBusy] = useState(true);
    const [note, setNote] = useState("");
    const needsInstall = isIOS() && !installed();
    const canUse = supported() && !needsInstall;

    useEffect(() => {
        if (!canUse) { setBusy(false); return; }
        currentSubscription()
            .then(sub => setOn(Boolean(sub) && Notification.permission === "granted"))
            .catch(() => {})
            .finally(() => setBusy(false));
    }, [canUse]);

    async function turnOn() {
        // This is the only place the app asks the phone for permission.
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
            setNote(permission === "denied" ? BLOCKED : "No problem. You can turn them on any time.");
            return;
        }
        const res = await fetch("/api/push", { cache: "no-store" });
        if (!res.ok) throw new Error("not_ready");
        const { publicKey } = await res.json();
        const reg = await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription())
            || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) });
        const saved = await fetch("/api/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subscription: sub.toJSON() })
        });
        if (!saved.ok) throw new Error("save");
        setOn(true);
        setNote("You're in. We'll let you know about new drops and restocks.");
    }

    async function turnOff() {
        const sub = await currentSubscription();
        if (sub) {
            await fetch("/api/push", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ endpoint: sub.endpoint })
            }).catch(() => {});
            await sub.unsubscribe().catch(() => {});
        }
        setOn(false);
        setNote("Notifications are off.");
    }

    async function toggle() {
        setBusy(true);
        setNote("");
        try {
            await (on ? turnOff() : turnOn());
        } catch (err) {
            setNote(err.message === "not_ready"
                ? "Notifications aren't available yet. Please check back soon."
                : Notification.permission === "denied" || /permission/i.test(err.message)
                    ? BLOCKED
                    : "Couldn't change this right now. Check your internet and try again.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cart-panel settings-panel" role="dialog" aria-labelledby="settings-title">
                <div className="cart-heading">
                    <h2 id="settings-title">SETTINGS</h2>
                    <button onClick={onClose} aria-label="Close"><X /></button>
                </div>

                <div className="setting-row">
                    <span className="setting-icon">{on ? <Bell size={20} /> : <BellOff size={20} />}</span>
                    <div>
                        <p className="setting-name" id="notif-label">Notifications</p>
                        <p className="setting-desc">New drops, restocks and offers from AMBERQUILL. No spam.</p>
                    </div>
                    <button
                        className={`switch ${on ? "on" : ""}`}
                        role="switch"
                        aria-checked={on}
                        aria-labelledby="notif-label"
                        onClick={toggle}
                        disabled={busy || !canUse}
                    ><span /></button>
                </div>

                {needsInstall && (
                    <p className="setting-note">On iPhone and iPad, notifications work once AMBERQUILL is on your Home Screen: tap Share, then “Add to Home Screen”, and open it from there.</p>
                )}
                {!needsInstall && !supported() && (
                    <p className="setting-note">This browser doesn't support notifications. Try Chrome, Edge, Firefox or Safari.</p>
                )}
                {note && <p className="setting-note" role="status">{note}</p>}
            </div>
        </div>
    );
}
