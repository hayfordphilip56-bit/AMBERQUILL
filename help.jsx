import React, { useState } from "react";
import { X, Smartphone, Monitor, Download, Check, MessageCircle } from "lucide-react";
import { t, isFrench } from "./i18n.jsx";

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

// The same steps in French (the button names are what French phones and browsers show).
const guidesFr = {
    iphone: {
        tab: "iPhone / iPad",
        icon: Smartphone,
        steps: [
            <>Ouvrez <b>amberquill.vercel.app</b> dans <b>Safari</b>. Si vous êtes dans Instagram ou WhatsApp, touchez <b>⋯</b> puis <b>Ouvrir dans le navigateur</b>.</>,
            <>Touchez le bouton <b>Partager</b> (un carré avec une flèche vers le haut) en bas de l'écran. Sur les iPhone récents, touchez d'abord <b>⋯</b>, puis <b>Partager</b>.</>,
            <>Faites défiler et touchez <b>Sur l'écran d'accueil</b>.</>,
            <>Touchez <b>Ajouter</b>. L'icône dorée <b>Amberquill</b> apparaît sur votre écran d'accueil.</>
        ]
    },
    android: {
        tab: "Android",
        icon: Smartphone,
        steps: [
            <>Ouvrez <b>amberquill.vercel.app</b> dans <b>Chrome</b>. Si vous êtes dans Instagram ou WhatsApp, touchez <b>⋮</b> puis <b>Ouvrir dans Chrome</b>.</>,
            <>Touchez le menu <b>⋮</b> en haut à droite.</>,
            <>Touchez <b>Installer l'application</b> ou <b>Ajouter à l'écran d'accueil</b>.</>,
            <>Touchez <b>Installer</b>. Amberquill apparaît sur votre écran d'accueil et dans vos applications.</>
        ],
        note: <>Vous utilisez <b>Samsung Internet</b> ? Touchez <b>≡</b> → <b>Ajouter la page à</b> → <b>Écran d'accueil</b>.</>
    },
    computer: {
        tab: "Ordinateur",
        icon: Monitor,
        steps: [
            <>Ouvrez <b>amberquill.vercel.app</b> dans <b>Chrome</b> ou <b>Microsoft Edge</b> (Windows, Mac, Linux ou Chromebook).</>,
            <>Cliquez sur l'<b>icône d'installation</b> à droite de la barre d'adresse (un petit écran avec une flèche vers le bas).</>,
            <>Cliquez sur <b>Installer</b>. Amberquill s'ouvre dans sa propre fenêtre et s'ajoute à votre menu Démarrer, au Dock ou à vos applications.</>
        ],
        note: <>Pas d'icône d'installation ? Dans Chrome, ouvrez <b>⋮</b> → <b>Caster, enregistrer et partager</b> → <b>Installer la page en tant qu'application</b>. Dans Edge, ouvrez <b>⋯</b> → <b>Applications</b> → <b>Installer ce site en tant qu'application</b>. Sur Mac avec <b>Safari</b>, choisissez <b>Fichier</b> → <b>Ajouter au Dock</b>.</>
    }
};

export default function HelpPanel({ onClose, installPrompt, onInstall, whatsapp }) {
    const [device, setDevice] = useState(guessDevice);
    const installed = runningAsApp();
    const list = isFrench() ? guidesFr : guides;
    const guide = list[device];

    return (
        <div className="overlay story-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <section className="story story-panel help-panel" role="dialog" aria-label={t("Help")}>
                <button className="product-close" onClick={onClose} aria-label={t("Close")}><X /></button>
                <p className="eyebrow">{t("HELP")}</p>
                <h2>{t("GET THE")}<br /><i>{t("APP.")}</i></h2>

                {installed ? (
                    <p className="help-installed"><Check size={18} /> {t("You're already using the Amberquill app.")}</p>
                ) : (
                    <>
                        <p className="help-intro">
                            {t("Add Amberquill to your phone or computer and open the shop in one tap, just like an app. It's free, takes a few seconds, and needs no App Store or Play Store.")}
                        </p>

                        {installPrompt && (
                            <button className="checkout help-install-now" onClick={onInstall}>
                                <Download size={16} /> {t("INSTALL AMBERQUILL NOW")}
                            </button>
                        )}

                        <div className="help-tabs" role="tablist">
                            {Object.entries(list).map(([key, g]) => {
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
                    <h3>{t("Still need help?")}</h3>
                    <p>{t("Questions about sizes, payment or delivery? We're happy to help.")}</p>
                    <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(t("Hi AMBERQUILL, I need some help."))}`}
                        target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={15} /> {t("CHAT WITH US ON WHATSAPP →")}
                    </a>
                </div>
            </section>
        </div>
    );
}
