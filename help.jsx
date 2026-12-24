import React, { useState } from "react";
import { X, Smartphone, Monitor, Download, Check, MessageCircle } from "lucide-react";

// Which device's steps to show first.
function guessDevice() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
    if (/Android/.test(ua)) return "android";
    return "computer";
}

function runningAsApp() {
    return window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
}

const guides = {
    iphone: {
        tab: "iPhone / iPad",
        icon: Smartphone,
        steps: [
            <>Open <b>amberquill.vercel.app</b> in <b>Safari</b>. If you're inside Instagram or WhatsApp, tap <b>⋯</b> and choose <b>Open in browser</b> first.</>,
            <>Tap the <b>Share</b> button (a square with an arrow pointing up) at the bottom of the screen. On newer iPhones, tap <b>⋯</b> first, then <b>Share</b>.</>,
            <>Scroll down and tap <b>Add to Home Screen</b>.</>,
            <>Tap <b>Add</b>. The gold quill <b>Amberquill</b> icon appears on your home screen.</>
        ]
    },
    android: {
        tab: "Android",
        icon: Smartphone,
        steps: [
            <>Open <b>amberquill.vercel.app</b> in <b>Chrome</b>. If you're inside Instagram or WhatsApp, tap <b>⋮</b> and choose <b>Open in Chrome</b> first.</>,
            <>Tap the <b>⋮</b> menu at the top right.</>,
            <>Tap <b>Install app</b> or <b>Add to Home screen</b>.</>,
            <>Tap <b>Install</b>. Amberquill appears on your home screen and in your apps list.</>
        ],
        note: <>Using <b>Samsung Internet</b>? Tap <b>≡</b> → <b>Add page to</b> → <b>Home screen</b>.</>
    },
    computer: {
        tab: "Computer",
        icon: Monitor,
        steps: [
            <>Open <b>amberquill.vercel.app</b> in <b>Chrome</b> or <b>Microsoft Edge</b> (Windows, Mac, Linux or Chromebook).</>,
            <>Click the <b>install icon</b> at the right end of the address bar (a small screen with a down arrow).</>,
            <>Click <b>Install</b>. Amberquill opens in its own window and is added to your Start menu, Dock or app launcher.</>
        ],
        note: <>No install icon? In Chrome open <b>⋮</b> → <b>Cast, save and share</b> → <b>Install page as app</b>. In Edge open <b>⋯</b> → <b>Apps</b> → <b>Install this site as an app</b>. On a Mac with <b>Safari</b>, choose <b>File</b> → <b>Add to Dock</b>.</>
    }
};

export default function HelpPanel({ onClose, installPrompt, onInstall, whatsapp }) {
    const [device, setDevice] = useState(guessDevice);
    const installed = runningAsApp();
    const guide = guides[device];

    return (
        <div className="overlay story-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <section className="story story-panel help-panel" role="dialog" aria-label="Help">
                <button className="product-close" onClick={onClose} aria-label="Close"><X /></button>
                <p className="eyebrow">HELP</p>
                <h2>GET THE<br /><i>APP.</i></h2>

                {installed ? (
                    <p className="help-installed"><Check size={18} /> You're already using the Amberquill app.</p>
                ) : (
                    <>
                        <p className="help-intro">
                            Add Amberquill to your phone or computer and open the shop in one tap, just like an app.
                            It's free, takes a few seconds, and needs no App Store or Play Store.
                        </p>

                        {installPrompt && (
                            <button className="checkout help-install-now" onClick={onInstall}>
                                <Download size={16} /> INSTALL AMBERQUILL NOW
                            </button>
                        )}

                        <div className="help-tabs" role="tablist">
                            {Object.entries(guides).map(([key, g]) => {
                                const Icon = g.icon;
                                return (
                                    <button key={key} role="tab" aria-selected={device === key}
                                        className={device === key ? "active" : ""} onClick={() => setDevice(key)}>
                                        <Icon size={15} /> {g.tab}
                                    </button>
                                );
                            })}
                        </div>

                        <ol className="help-steps" key={device}>
                            {guide.steps.map((step, i) => <li key={i}>{step}</li>)}
                        </ol>
                        {guide.note && <p className="help-note">{guide.note}</p>}
                    </>
                )}

                <div className="help-more">
                    <h3>Still need help?</h3>
                    <p>Questions about sizes, payment or delivery? We're happy to help.</p>
                    <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("Hi AMBERQUILL, I need some help.")}`}
                        target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={15} /> CHAT WITH US ON WHATSAPP →
                    </a>
                </div>
            </section>
        </div>
    );
}
