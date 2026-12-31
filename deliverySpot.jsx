import React, { useEffect, useRef, useState } from "react";
import { MapPin, Check } from "lucide-react";
import { t } from "./i18n.jsx";

// The exact delivery spot, shared by the customer at checkout if they choose to: { lat, lng, acc }
// (acc = how close it is, in metres). The phone always asks for permission first.

// Google Maps links (they open the Google Maps app on phones that have it): the spot, and the way there.
export const mapLink = spot => `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;
export const directionsLink = spot => `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`;
const ROUGH = 150; // metres: beyond this the spot is too vague to deliver to on its own

export default function DeliverySpot({ spot, onChange }) {
    const [state, setState] = useState("idle"); // idle | finding | denied | failed
    const live = useRef(true);
    useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

    function find() {
        if (!navigator.geolocation) { setState("failed"); return; }
        setState("finding");
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                if (!live.current) return;
                setState("idle");
                onChange({ lat: Number(coords.latitude.toFixed(5)), lng: Number(coords.longitude.toFixed(5)), acc: Math.round(coords.accuracy) });
            },
            err => { if (live.current) setState(err.code === 1 ? "denied" : "failed"); },
            { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
        );
    }

    if (spot) {
        return (
            <div className="spot is-set" role="status">
                <p><Check size={15} /> <b>{t("Delivery location added")}</b> {t("(within about {n} m)", { n: spot.acc })}</p>
                {spot.acc > ROUGH && <small>{t("This is only approximate. Turn on your phone's location (GPS) and try again, or describe the place in the notes.")}</small>}
                <div className="spot-actions">
                    <a className="text-button" href={mapLink(spot)} target="_blank" rel="noopener noreferrer">{t("CHECK ON GOOGLE MAPS")}</a>
                    <button type="button" className="text-button" onClick={find} disabled={state === "finding"}>{state === "finding" ? t("Finding you…") : t("UPDATE")}</button>
                    <button type="button" className="text-button" onClick={() => { setState("idle"); onChange(null); }}>{t("REMOVE")}</button>
                </div>
            </div>
        );
    }
    return (
        <div className="spot">
            <button type="button" className="spot-button" onClick={find} disabled={state === "finding"}>
                <MapPin size={16} /> {state === "finding" ? t("Finding you…") : t("Share my delivery location")}
            </button>
            <small>{t("Optional. Only tap this if you're at the place where you want your order delivered. Only AMBERQUILL and the person delivering will see it.")}</small>
            {state === "denied" && <small className="spot-problem" role="alert">{t("Location is turned off for this site. You can allow it in your browser's settings, or just type your area above.")}</small>}
            {state === "failed" && <small className="spot-problem" role="alert">{t("We couldn't find your location. Check that your phone's location is on and try again, or just type your area above.")}</small>}
        </div>
    );
}
