import React, { useSyncExternalStore } from "react";
import FR from "./fr.js";

// English / French. The customer picks in the menu (or the footer); the first time, we follow the
// phone's own language. Every piece of text goes through t("English text"), which gives the French
// from fr.js when French is on (or the English if a line hasn't been translated yet).
const STORE = "amberquill-lang";
export const LANGUAGES = [["en", "English"], ["fr", "Français"]];

function firstLang() {
    try {
        const saved = localStorage.getItem(STORE);
        if (saved === "en" || saved === "fr") return saved;
    } catch { /* ignore */ }
    return /^fr\b/i.test(navigator.language || "") ? "fr" : "en";
}

let lang = typeof window === "undefined" ? "en" : firstLang();
const listeners = new Set();
if (typeof document !== "undefined") document.documentElement.lang = lang;

export const getLang = () => lang;
export const isFrench = () => lang === "fr";
// For dates and numbers.
export const locale = () => (lang === "fr" ? "fr-FR" : "en-GB");

export function t(text, vars) {
    let out = (lang === "fr" && FR[text]) || text;
    if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
    return out;
}

// "1 item" / "3 items", in either language.
export const plural = (n, one, many) => t(n === 1 ? one : many, { n });

export function setLang(next) {
    if (next === lang || !LANGUAGES.some(([code]) => code === next)) return;
    lang = next;
    try { localStorage.setItem(STORE, next); } catch { /* ignore */ }
    document.documentElement.lang = next;
    listeners.forEach(fn => fn());
}

const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const useLang = () => useSyncExternalStore(subscribe, getLang, getLang);

// Redraws everything inside it in the new language when the customer switches.
export function LangRoot({ children }) {
    const current = useLang();
    return <React.Fragment key={current}>{children}</React.Fragment>;
}

// English · Français buttons (menu, footer, account page).
export function LanguagePicker({ className = "", onPicked }) {
    const current = useLang();
    return (
        <div className={`lang-picker ${className}`} role="group" aria-label={t("Language")}>
            {LANGUAGES.map(([code, name]) => (
                <button key={code} lang={code} className={current === code ? "on" : ""} aria-pressed={current === code}
                    onClick={() => { setLang(code); onPicked?.(code); }}>
                    {name}
                </button>
            ))}
        </div>
    );
}
