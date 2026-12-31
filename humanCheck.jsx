import React, { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { t } from "./i18n.jsx";

const KEY = "amberquill-human";
const REMEMBER_DAYS = 30;
const HOLD_MS = 1500;

// Search engines and link previews skip the check, so Google can still read the shop
// and WhatsApp/Instagram link previews keep working.
const CRAWLERS = /googlebot|google-inspectiontool|googleother|adsbot|mediapartners|apis-google|bingbot|duckduckbot|yandex|baiduspider|slurp|applebot|facebookexternalhit|facebot|twitterbot|linkedinbot|whatsapp|telegrambot|discordbot|pinterest|chrome-lighthouse|vercelbot/i;

function alreadyVerified() {
    if (CRAWLERS.test(navigator.userAgent)) return true;
    try {
        const at = Number(localStorage.getItem(KEY));
        return at > 0 && Date.now() - at < REMEMBER_DAYS * 864e5;
    } catch {
        return false;
    }
}

// A "Verify you are human" screen shown once per visitor (remembered for 30 days).
// A real person ticks the box; anything that looks automated is asked to press and hold instead.
export default function HumanCheck() {
    const [stage, setStage] = useState(() => (alreadyVerified() ? "done" : "ask")); // ask | hold | checking | passed | done
    const [holding, setHolding] = useState(false);
    const shownAt = useRef(Date.now());
    const activity = useRef({ moves: 0, keys: 0 });
    const holdTimer = useRef(null);
    const boxRef = useRef(null);

    useEffect(() => {
        if (stage === "done") return;
        document.body.style.overflow = "hidden";
        const move = () => { activity.current.moves++; };
        const key = () => { activity.current.keys++; };
        window.addEventListener("pointermove", move);
        window.addEventListener("touchstart", move);
        window.addEventListener("keydown", key);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("pointermove", move);
            window.removeEventListener("touchstart", move);
            window.removeEventListener("keydown", key);
        };
    }, [stage === "done"]);

    useEffect(() => {
        if (stage === "ask" || stage === "hold") boxRef.current?.focus();
    }, [stage]);

    function pass() {
        setStage("checking");
        setTimeout(() => {
            setStage("passed");
            try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode: ask again next visit */ }
            setTimeout(() => setStage("done"), 900);
        }, 800);
    }

    function tick(e) {
        const quick = Date.now() - shownAt.current < 700;
        const noPerson = activity.current.moves === 0 && activity.current.keys === 0;
        if (!e.isTrusted || quick || noPerson) {
            setStage("hold");
            return;
        }
        pass();
    }

    function startHold(e) {
        if (!e.isTrusted || stage !== "hold") return;
        setHolding(true);
        holdTimer.current = setTimeout(() => { setHolding(false); pass(); }, HOLD_MS);
    }

    function stopHold() {
        clearTimeout(holdTimer.current);
        setHolding(false);
    }

    if (stage === "done") return null;

    return (
        <div className={`human-check ${stage === "passed" ? "leaving" : ""}`} role="dialog" aria-modal="true" aria-labelledby="human-title">
            <div className="human-card">
                <img src="/brand/quill-small.png" alt="" className="human-quill on-light" />
                <img src="/brand/quill-small-dark.png" alt="" className="human-quill on-dark" loading="lazy" />
                <p className="human-brand">AMBERQUILL</p>
                <h2 id="human-title">{t("Quick check: are you human?")}</h2>
                <p className="human-sub">{t("This keeps the shop safe from bots and fake orders. You'll only be asked once.")}</p>

                {stage === "hold" ? (
                    <button
                        ref={boxRef}
                        className={`human-hold ${holding ? "holding" : ""}`}
                        style={{ "--hold": `${HOLD_MS}ms` }}
                        onPointerDown={startHold}
                        onPointerUp={stopHold}
                        onPointerLeave={stopHold}
                        onPointerCancel={stopHold}
                        onKeyDown={e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) startHold(e); }}
                        onKeyUp={stopHold}
                        onContextMenu={e => e.preventDefault()}
                    >
                        <span className="human-hold-fill" aria-hidden="true" />
                        <span className="human-hold-text">{holding ? t("Keep holding…") : t("Press and hold")}</span>
                    </button>
                ) : (
                    <button
                        ref={boxRef}
                        className={`human-box ${stage}`}
                        onClick={stage === "ask" ? tick : undefined}
                        aria-pressed={stage !== "ask"}
                        aria-live="polite"
                    >
                        <span className="human-tick" aria-hidden="true">
                            {stage === "checking" && <span className="human-spin" />}
                            {stage === "passed" && <Check size={20} strokeWidth={3} />}
                        </span>
                        <span>{stage === "passed" ? t("Verified. Welcome in!") : stage === "checking" ? t("Checking…") : t("I'm human")}</span>
                    </button>
                )}

                {stage === "hold" && <p className="human-hint">{t("One more step: press and hold the button until it fills.")}</p>}
            </div>
        </div>
    );
}
