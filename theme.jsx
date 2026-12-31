import React, { useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
import { t } from "./i18n.jsx";

// Light / dark. The site matches the phone's own setting, and changes with it while it's open.
// Tapping the sun/moon shows the other look, only until the phone's setting next changes.
// index.html uses the same rule before the page is drawn.
const STORE = "amberquill-look"; // set only while the visitor has tapped to the opposite of their phone
const phone = window.matchMedia?.("(prefers-color-scheme: dark)");
const phoneMode = () => (phone?.matches ? "dark" : "light");
const listeners = new Set();
let tapped = null;
let mode = "light";

function save(look) {
    tapped = look;
    try { look ? localStorage.setItem(STORE, look) : localStorage.removeItem(STORE); } catch { /* ignore */ }
}

function show() {
    // The phone now has the look that was tapped: go back to simply matching it.
    if (tapped === phoneMode()) save(null);
    mode = tapped || phoneMode();
    document.documentElement.setAttribute("data-theme", mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? "#0a0907" : "#1b1b18");
    listeners.forEach(tell => tell());
}

try {
    localStorage.removeItem("amberquill-theme"); // older versions kept a tapped look for good
    const saved = localStorage.getItem(STORE);
    if (saved === "dark" || saved === "light") tapped = saved;
} catch { /* ignore */ }
show();
if (phone?.addEventListener) phone.addEventListener("change", show);
else phone?.addListener?.(show); // older iPhones
// Phones can miss the change while the app is in the background, so check again on return.
document.addEventListener("visibilitychange", () => { if (!document.hidden) show(); });

function toggle() {
    // brief fade so the switch feels smooth, not a jump
    document.documentElement.classList.add("theme-fade");
    setTimeout(() => document.documentElement.classList.remove("theme-fade"), 450);
    save(mode === "dark" ? "light" : "dark");
    show();
}

const subscribe = tell => { listeners.add(tell); return () => listeners.delete(tell); };

// Returns the mode on screen ("light" or "dark") and a function that switches to the other one.
export function useTheme() {
    return [useSyncExternalStore(subscribe, () => mode), toggle];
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
