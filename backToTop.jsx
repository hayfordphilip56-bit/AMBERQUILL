import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { t } from "./i18n.jsx";

// A small round arrow that appears once you've scrolled a good way down, and glides you back to the top.
export default function BackToTop() {
    const [show, setShow] = useState(false);

    useEffect(() => {
        let frame = 0;
        const check = () => {
            frame = 0;
            setShow(window.scrollY > Math.max(600, window.innerHeight * 0.9));
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
        check();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
    }, []);

    function toTop() {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }

    return (
        <button className={`back-to-top ${show ? "show" : ""}`} onClick={toTop} aria-label={t("Back to top")} tabIndex={show ? 0 : -1} aria-hidden={!show}>
            <ArrowUp size={18} strokeWidth={2} />
        </button>
    );
}
