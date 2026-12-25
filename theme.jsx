import React, { useEffect, useState } from "react";
import { SunMoon, Sun, Moon } from "lucide-react";

// Appearance: Auto (follow the device's light/dark setting), Light or Dark.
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

// Say "phone", "tablet" or "computer" so the hint fits the device being used.
function deviceName() {
    const ua = navigator.userAgent;
    if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "tablet";
    if (/Mobi|iPhone|iPod|Android/i.test(ua)) return "phone";
    return "computer";
}

const OPTIONS = [
    ["system", "Auto", SunMoon],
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
            {choice === "system" && <p className="theme-hint">Matches your {deviceName()}'s light or dark setting.</p>}
        </div>
    );
}
