import React, { useEffect, useRef, useState } from "react";

// Looping background videos behind the category titles (free to use, from Pexels).
//   Tops (all):  a man and a woman in white T-shirts (MART PRODUCTION)
//   Tops → Men / Women, Joggers: Monstera Production · Hoodies: MART PRODUCTION
// Phones get a smaller file; "reduce motion" and data-saver users just see the still picture.
// pos / phonePos: which part of the picture stays in view when the screen crops it.
const VIDEOS = {
    // Phones get an upright clip from the same shoot, so both people fit on the narrow screen.
    Tops: {
        id: 8165949, fps: 25, label: "A man and a woman in white T-shirts", poster: "photo", pos: "50% 30%",
        phoneClip: { id: 8165884, fps: 25, size: "hd_720_1366", poster: "photo" }, phonePos: "50% 35%"
    },
    // The man's "960" file is really only 426 px wide, so phones use 1366 for him.
    "Tops:Men": { id: 6323031, fps: 30, label: "A man in a beige hoodie", phone: "hd_1366_720" },
    "Tops:Women": { id: 6321873, fps: 30, label: "A woman in a white hoodie" },
    Hoodies: { id: 8165695, fps: 25, label: "A man in a white hoodie", poster: "photo", pos: "50% 25%", phonePos: "50% 20%" },
    Joggers: { id: 6322777, fps: 30, label: "A man in grey joggers and a hoodie", poster: "photo", pos: "60% 80%", phonePos: "55% 100%" }
};
const file = (v, size) => `https://videos.pexels.com/video-files/${v.id}/${v.id}-${size}_${v.fps}fps.mp4`;
const poster = v => v.poster === "photo"
    ? `https://images.pexels.com/videos/${v.id}/pexels-photo-${v.id}.jpeg?auto=compress&cs=tinysrgb&w=1280`
    : `https://images.pexels.com/videos/${v.id}/pictures/preview-0.jpg`;

// Which video (if any) goes behind a category page, given the Men / Women chip on Tops.
export const categoryVideo = (page, gender) => {
    const key = gender ? `${page}:${gender}` : page;
    return VIDEOS[key] ? key : null;
};

function stillOnly() {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const c = navigator.connection;
    return Boolean(reduce || c?.saveData || /(^|-)2g$/.test(c?.effectiveType || ""));
}

export default function CategoryHero({ video: key }) {
    const small = typeof window !== "undefined" && window.matchMedia?.("(max-width: 700px)").matches;
    const base = VIDEOS[key];
    // On phones, a video may swap in an upright clip (keeping its other settings).
    const v = base && small && base.phoneClip ? { ...base, ...base.phoneClip, phone: base.phoneClip.size } : base;
    const video = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [still] = useState(stillOnly);

    // Only play while it's on screen, to save battery and data.
    useEffect(() => {
        const el = video.current;
        if (!el || !("IntersectionObserver" in window)) return;
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) el.play().catch(() => {});
            else el.pause();
        });
        io.observe(el);
        return () => io.disconnect();
    }, [key]);

    if (!v) return null;
    return (
        <div className={`gender-hero ${playing ? "is-playing" : ""}`} aria-hidden="true"
            style={{ ...(v.pos && { "--pos": v.pos }), ...(v.phonePos && { "--pos-phone": v.phonePos }) }}>
            <img className="gender-hero-media" src={poster(v)} alt="" />
            {!still && (
                <video
                    key={key}
                    ref={video}
                    className="gender-hero-media"
                    src={file(v, small ? (v.phone || "sd_960_506") : "hd_1366_720")}
                    poster={poster(v)}
                    autoPlay muted loop playsInline preload="auto"
                    onPlaying={() => setPlaying(true)}
                    title={v.label}
                />
            )}
            <span className="gender-hero-shade" />
        </div>
    );
}
