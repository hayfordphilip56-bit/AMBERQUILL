import React, { useEffect, useRef, useState } from "react";

// Looping background videos for Tops → Men / Women (free to use, from Pexels: Monstera Production).
// Phones get a smaller file; "reduce motion" and data-saver users just see the still picture.
const VIDEOS = {
    // phone: the file used on small screens (the man's "960" file is really only 426 px wide, so he uses 1366)
    Men: { id: 6323031, label: "A man in a beige hoodie", phone: "hd_1366_720" },
    Women: { id: 6321873, label: "A woman in a white hoodie", phone: "sd_960_506" }
};
const file = (id, size) => `https://videos.pexels.com/video-files/${id}/${id}-${size}_30fps.mp4`;
const poster = id => `https://images.pexels.com/videos/${id}/pictures/preview-0.jpg`;

function stillOnly() {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const c = navigator.connection;
    return Boolean(reduce || c?.saveData || /(^|-)2g$/.test(c?.effectiveType || ""));
}

export const hasGenderVideo = gender => Boolean(VIDEOS[gender]);

export default function GenderHero({ gender }) {
    const v = VIDEOS[gender];
    const video = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [still] = useState(stillOnly);
    const small = typeof window !== "undefined" && window.matchMedia?.("(max-width: 700px)").matches;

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
    }, [gender]);

    if (!v) return null;
    return (
        <div className={`gender-hero ${playing ? "is-playing" : ""}`} aria-hidden="true">
            <img className="gender-hero-media" src={poster(v.id)} alt="" />
            {!still && (
                <video
                    key={gender}
                    ref={video}
                    className="gender-hero-media"
                    src={file(v.id, small ? v.phone : "hd_1366_720")}
                    poster={poster(v.id)}
                    autoPlay muted loop playsInline preload="auto"
                    onPlaying={() => setPlaying(true)}
                    title={v.label}
                />
            )}
            <span className="gender-hero-shade" />
        </div>
    );
}
