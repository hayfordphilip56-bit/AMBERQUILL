import React, { useEffect, useState } from "react";
import { RefreshCw, X, Check } from "lucide-react";
import { t } from "./i18n.jsx";

/* global __BUILD_ID__ */
const CURRENT = typeof __BUILD_ID__ !== "undefined" ? __BUILD_ID__ : "dev";
const CHECK_EVERY = 5 * 60 * 1000; // also checks whenever the app is reopened or brought back
const JUST_UPDATED = "amberquill-just-updated";

// Fetch the newest page from the internet and put it in the offline copy, so the reload
// shows the new version even on a slow connection (instead of the saved older copy).
async function freshen() {
    try {
        const reg = await navigator.serviceWorker?.getRegistration();
        await reg?.update();
    } catch { /* ignore */ }
    try {
        const res = await fetch("/", { cache: "no-store" });
        if (res.ok && "caches" in window) {
            const names = (await caches.keys()).filter(n => /^amberquill-v\d+$/.test(n));
            await Promise.all(names.map(async n => (await caches.open(n)).put("/", res.clone())));
        }
    } catch { /* offline: the reload will still try the internet first */ }
}

// Shows "A new version is ready · UPDATE" when a newer version of the site has been published,
// so people with the app on their home screen get changes without deleting and re-adding it.
export default function UpdatePrompt() {
    const [newVersion, setNewVersion] = useState(null);
    const [dismissed, setDismissed] = useState(null);
    const [updating, setUpdating] = useState(false);
    const [justUpdated, setJustUpdated] = useState(() => {
        try {
            const flag = sessionStorage.getItem(JUST_UPDATED);
            sessionStorage.removeItem(JUST_UPDATED);
            return Boolean(flag);
        } catch { return false; }
    });

    useEffect(() => {
        if (!justUpdated) return;
        const timer = setTimeout(() => setJustUpdated(false), 3500);
        return () => clearTimeout(timer);
    }, [justUpdated]);

    async function update() {
        setUpdating(true);
        try { sessionStorage.setItem(JUST_UPDATED, "1"); } catch { /* ignore */ }
        await Promise.race([freshen(), new Promise(r => setTimeout(r, 8000))]);
        window.location.reload();
    }

    useEffect(() => {
        if (CURRENT === "dev") return;
        let stopped = false;

        async function check() {
            if (document.visibilityState !== "visible") return;
            try {
                const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
                if (!res.ok) return;
                const { version } = await res.json();
                if (!stopped && version && version !== CURRENT) setNewVersion(version);
            } catch {
                // Offline or blocked: try again next time.
            }
        }

        check();
        const timer = setInterval(check, CHECK_EVERY);
        document.addEventListener("visibilitychange", check);
        window.addEventListener("focus", check);
        window.addEventListener("online", check);
        return () => {
            stopped = true;
            clearInterval(timer);
            document.removeEventListener("visibilitychange", check);
            window.removeEventListener("focus", check);
            window.removeEventListener("online", check);
        };
    }, []);

    if (justUpdated && !newVersion) {
        return (
            <div className="update-prompt update-done" role="status">
                <Check size={18} className="update-icon" />
                <div className="update-text"><strong>{t("You're up to date")}</strong><span>{t("Enjoy the latest Amberquill.")}</span></div>
            </div>
        );
    }

    if (!newVersion || dismissed === newVersion) return null;

    return (
        <div className="update-prompt" role="status">
            <RefreshCw size={18} className={`update-icon ${updating ? "spinning" : ""}`} />
            <div className="update-text">
                <strong>{t("New update available")}</strong>
                <span>{t("Get the latest Amberquill.")}</span>
            </div>
            <button className="update-button" onClick={update} disabled={updating}>{updating ? t("UPDATING…") : t("UPDATE")}</button>
            <button className="update-close" onClick={() => setDismissed(newVersion)} aria-label={t("Not now")} disabled={updating}>
                <X size={16} />
            </button>
        </div>
    );
}
