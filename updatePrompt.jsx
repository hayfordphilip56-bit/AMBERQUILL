import React, { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

/* global __BUILD_ID__ */
const CURRENT = typeof __BUILD_ID__ !== "undefined" ? __BUILD_ID__ : "dev";
const CHECK_EVERY = 10 * 60 * 1000; // also checks whenever the app is reopened or brought back

// Shows "A new version is ready · UPDATE" when a newer version of the site has been published,
// so people with the app on their home screen get changes without deleting and re-adding it.
export default function UpdatePrompt() {
    const [newVersion, setNewVersion] = useState(null);
    const [dismissed, setDismissed] = useState(null);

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

    if (!newVersion || dismissed === newVersion) return null;

    return (
        <div className="update-prompt" role="status">
            <RefreshCw size={18} className="update-icon" />
            <div className="update-text">
                <strong>New update available</strong>
                <span>Get the latest Amberquill.</span>
            </div>
            <button className="update-button" onClick={() => window.location.reload()}>UPDATE</button>
            <button className="update-close" onClick={() => setDismissed(newVersion)} aria-label="Not now">
                <X size={16} />
            </button>
        </div>
    );
}
