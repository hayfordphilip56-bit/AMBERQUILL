import React, { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";
import { t } from "./i18n.jsx";

// Light / dark. Until a visitor taps the sun/moon beside AMBERQUILL, the site follows their
// device's own light or dark setting. index.html applies the saved choice before the page is drawn.
const STORE = "amberquill-theme"; // "light", "dark", or "system" (follow the device)
const darkQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

const resolve = choice => (choice === "dark" || (choice !== "light" && darkQuery()?.matches) ? "dark" : "light");

function apply(mode) {
    document.documentElement.setAttribute("data-theme", mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? "#0a0907" : "#1b1b18");
}

function loadChoice() {
    try { return localStorage.getItem(STORE) || "system"; } catch { return "system"; }
}

// Returns the mode on screen ("light" or "dark") and a function that switches to the other one.
export function useTheme() {
    const [choice, setChoice] = useState(loadChoice);
    const [mode, setMode] = useState(() => resolve(loadChoice()));

    useEffect(() => {
        const update = () => { const m = resolve(choice); setMode(m); apply(m); };
        update();
        try { localStorage.setItem(STORE, choice); } catch { /* ignore */ }
        // Keep every switch on the page in step (the shop's and the owner dashboard's).
        window.dispatchEvent(new CustomEvent("aq-theme", { detail: choice }));
        if (choice !== "system") return;
        // Follow the device when it switches between light and dark (e.g. at sunset).
        const q = darkQuery();
        q?.addEventListener?.("change", update);
        return () => q?.removeEventListener?.("change", update);
    }, [choice]);

    useEffect(() => {
        const onOther = e => setChoice(c => (e.detail && e.detail !== c ? e.detail : c));
        window.addEventListener("aq-theme", onOther);
        return () => window.removeEventListener("aq-theme", onOther);
    }, []);

    function toggle() {
        // brief fade so the switch feels smooth, not a jump
        document.documentElement.classList.add("theme-fade");
        setTimeout(() => document.documentElement.classList.remove("theme-fade"), 450);
        setChoice(mode === "dark" ? "light" : "dark");
    }

    return [mode, toggle];
}

// The sun / half-moon button beside the AMBERQUILL name: sun when light mode is on, moon when dark is on.
export function ThemeToggle({ mode, onToggle }) {
    const dark = mode === "dark";
    return (
        <button
            className={`theme-toggle ${dark ? "is-dark" : "is-light"}`}
            onClick={onToggle}
            aria-label={dark ? t("Dark mode is on. Switch to light mode") : t("Light mode is on. Switch to dark mode")}
            title={dark ? t("Switch to light mode") : t("Switch to dark mode")}
        >
            <span className="theme-icon sun" aria-hidden="true"><Sun size={15} strokeWidth={2.2} /></span>
            <span className="theme-icon moon" aria-hidden="true"><Moon size={14} strokeWidth={2.2} fill="currentColor" /></span>
        </button>
    );
}
