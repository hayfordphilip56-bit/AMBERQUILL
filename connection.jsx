import React, { useEffect, useRef, useState } from "react";
import { t } from "./i18n.jsx";

/* Weak or no internet: never throw the person out. The shop stays open (a copy is saved on the phone),
   and a quill screen shows while we wait for the connection to come back. */

const PING_TIMEOUT = 7000;   // a check slower than this counts as bad internet
const RETRY_EVERY = 5000;    // while offline, check again this often
const RESTORED_KEY = "amberquill-restored"; // marks a refresh we did ourselves after the connection came back
const REFRESH_AFTER = 1800;  // show "Connection restored" this long, then refresh

/* global __BUILD_ID__ */
const IS_DEV = typeof __BUILD_ID__ === "undefined" || __BUILD_ID__ === "dev"; // no version.json while working locally

async function ping() {
    if (!navigator.onLine) return false;
    if (IS_DEV) return true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PING_TIMEOUT);
    try {
        const res = await fetch(`/version.json?ping=${Date.now()}`, { cache: "no-store", signal: controller.signal });
        return res.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

export default function ConnectionStatus() {
    const [offline, setOffline] = useState(false);
    const [minimised, setMinimised] = useState(false);
    const [checking, setChecking] = useState(false);
    // "restored" = just came back (about to refresh); "fresh" = the refresh has happened
    const [backOnline, setBackOnline] = useState(() => {
        try {
            if (sessionStorage.getItem(RESTORED_KEY) === "1") {
                sessionStorage.removeItem(RESTORED_KEY);
                return "fresh";
            }
        } catch { /* storage blocked */ }
        return false;
    });
    const offlineRef = useRef(false);

    // Hide the "up to date" message shortly after the refresh.
    useEffect(() => {
        if (backOnline !== "fresh") return;
        const timer = setTimeout(() => setBackOnline(false), 2500);
        return () => clearTimeout(timer);
    }, [backOnline]);

    useEffect(() => {
        let retry = null;
        let stopped = false;

        const goOffline = () => {
            if (offlineRef.current) return;
            offlineRef.current = true;
            setOffline(true);
            setMinimised(false);
            clearInterval(retry);
            retry = setInterval(check, RETRY_EVERY);
        };
        const goOnline = () => {
            if (!offlineRef.current) return;
            offlineRef.current = false;
            clearInterval(retry);
            setOffline(false);
            setBackOnline("restored");
            setTimeout(() => {
                if (stopped) return;
                // Don't wipe out something the person is typing (e.g. delivery details); just say we're back.
                const typing = document.activeElement?.matches?.("input, textarea, select");
                if (typing) { setBackOnline(false); return; }
                try { sessionStorage.setItem(RESTORED_KEY, "1"); } catch { /* still refresh */ }
                window.location.reload();
            }, REFRESH_AFTER);
        };
        async function check() {
            const ok = await ping();
            if (stopped) return;
            ok ? goOnline() : goOffline();
        }

        const onOffline = () => goOffline();
        const onOnline = () => check();
        const onVisible = () => document.visibilityState === "visible" && check();

        window.addEventListener("offline", onOffline);
        window.addEventListener("online", onOnline);
        document.addEventListener("visibilitychange", onVisible);
        window.__amberquillCheckConnection = check;
        if (!navigator.onLine) goOffline();
        // Phones often report "online" on a connection too weak to use, so check for real too.
        const first = setTimeout(check, 1500);
        const steady = setInterval(() => !offlineRef.current && document.visibilityState === "visible" && check(), 60000);

        return () => {
            stopped = true;
            clearTimeout(first);
            clearInterval(steady);
            clearInterval(retry);
            window.removeEventListener("offline", onOffline);
            window.removeEventListener("online", onOnline);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, []);

    async function tryAgain() {
        setChecking(true);
        await window.__amberquillCheckConnection?.();
        setChecking(false);
    }

    if (backOnline) {
        return (
            <div className="net-pill net-back" role="status">
                {backOnline === "fresh" ? t("✓ Connection restored · you're up to date") : <><span className="net-spin" aria-hidden="true" /> {t("Connection restored · refreshing…")}</>}
            </div>
        );
    }
    if (!offline) return null;

    if (minimised) {
        return (
            <button className="net-pill" onClick={() => setMinimised(false)} role="status">
                <img src="/brand/quill-small.png" alt="" className="net-pill-quill" />
                {t("Weak connection · tap for details")}
            </button>
        );
    }

    return (
        <div className="net-screen" role="alertdialog" aria-label={t("Weak internet connection")}>
            <div className="net-card">
                <div className="net-quill-wrap">
                    <img src="/brand/quill-small.png" alt="" className="net-quill" />
                    <span className="net-ink" />
                </div>
                <h2>{t("Weak connection")}</h2>
                <p>{t("Your internet is slow or switched off. Don't worry, you're still in. We'll carry on as soon as it's back.")}</p>
                <div className="net-dots" aria-hidden="true"><i /><i /><i /></div>
                <button className="checkout net-retry" onClick={tryAgain} disabled={checking}>
                    {checking ? t("CHECKING…") : t("TRY AGAIN")}
                </button>
                <button className="text-button net-keep" onClick={() => setMinimised(true)}>{t("KEEP BROWSING")}</button>
            </div>
        </div>
    );
}
