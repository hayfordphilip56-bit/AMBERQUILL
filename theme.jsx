import React, { useEffect, useState } from "react";
import { Smartphone, Sun, Moon } from "lucide-react";

// Appearance: Phone (follow the phone's light/dark setting), Light or Dark.
// index.html applies the saved choice before the page is drawn; this keeps it up to date.
const STORE = "amberquill-theme";
const darkQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

function apply(choice) {
    const dark = choice === "dark" || (choice === "system" && darkQuery()?.matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0a0907" : "#1b1b18");
}

function loadChoice() {
    try { return localStorage.getItem(STORE) || "system"; } catch { return "system"; }
}

export function useTheme() {
    const [choice, setChoice] = useState(loadChoice);

    useEffect(() => {
        apply(choice);
        try { localStorage.setItem(STORE, choice); } catch { /* ignore */ }
        if (choice !== "system") return;
        // Follow the phone when it switches between light and dark (e.g. at sunset).
        const q = darkQuery();
        const onChange = () => apply("system");
        q?.addEventListener?.("change", onChange);
        return () => q?.removeEventListener?.("change", onChange);
    }, [choice]);

    return [choice, setChoice];
}

const OPTIONS = [
    ["system", "Phone", Smartphone],
    ["light", "Light", Sun],
    ["dark", "Dark", Moon]
];

export function ThemeSwitch({ choice, onChange }) {
    return (
        <div className="theme-switch">
            <p className="theme-label">APPEARANCE</p>
            <div className="theme-options" role="radiogroup" aria-label="Appearance">
                {OPTIONS.map(([value, label, Icon]) => (
                    <button
                        key={value}
                        role="radio"
                        aria-checked={choice === value}
                        className={choice === value ? "on" : ""}
                        onClick={() => {
                            // brief fade so the switch feels smooth, not a jump
                            document.documentElement.classList.add("theme-fade");
                            setTimeout(() => document.documentElement.classList.remove("theme-fade"), 400);
                            onChange(value);
                        }}
                    >
                        <Icon size={15} /> {label}
                    </button>
                ))}
            </div>
            {choice === "system" && <p className="theme-hint">Matches your phone's light or dark setting.</p>}
        </div>
    );
}
