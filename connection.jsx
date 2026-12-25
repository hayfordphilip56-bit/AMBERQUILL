import React, { useEffect, useRef, useState } from "react";

/* Weak or no internet: never throw the person out. The shop stays open (a copy is saved on the phone),
   and a quill screen shows while we wait for the connection to come back. */

const PING_TIMEOUT = 7000;   // a check slower than this counts as bad internet
const RETRY_EVERY = 5000;    // while offline, check again this often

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
    const [backOnline, setBackOnline] = useState(false);
    const offlineRef = useRef(false);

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
            setBackOnline(true);
            setTimeout(() => !stopped && setBackOnline(false), 2500);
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
        return <div className="net-pill net-back" role="status">✓ Back online</div>;
    }
    if (!offline) return null;

    if (minimised) {
        return (
            <button className="net-pill" onClick={() => setMinimised(false)} role="status">
                <img src="/brand/quill-small.png" alt="" className="net-pill-quill" />
                Weak connection · tap for details
            </button>
        );
    }

    return (
        <div className="net-screen" role="alertdialog" aria-label="Weak internet connection">
            <div className="net-card">
                <div className="net-quill-wrap">
                    <img src="/brand/quill-small.png" alt="" className="net-quill" />
                    <span className="net-ink" />
                </div>
                <h2>Weak connection</h2>
                <p>Your internet is slow or switched off. Don't worry, you're still in. We'll carry on as soon as it's back.</p>
                <div className="net-dots" aria-hidden="true"><i /><i /><i /></div>
                <button className="checkout net-retry" onClick={tryAgain} disabled={checking}>
                    {checking ? "CHECKING…" : "TRY AGAIN"}
                </button>
                <button className="text-button net-keep" onClick={() => setMinimised(true)}>KEEP BROWSING</button>
            </div>
        </div>
    );
}
