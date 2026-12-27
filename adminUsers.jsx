import React from "react";
import { Smartphone, Tablet, Monitor, Mail, KeyRound, Phone, Search } from "lucide-react";

// One customer account on the SIGN-UPS tab: how they sign in, and every phone they've used,
// with the exact model where the phone tells us.

const when = at => (at ? new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const METHOD = m => (m === "Email" ? "Email and password" : m || "Unknown");

function MethodBadge({ method }) {
    const name = METHOD(method);
    const Icon = name === "Google" ? null : name.startsWith("Email") ? KeyRound : name === "Phone number" ? Phone : null;
    return (
        <span className={`usr-method usr-${name === "Google" ? "google" : "other"}`}>
            {name === "Google" ? <b className="usr-g" aria-hidden="true">G</b> : Icon && <Icon size={12} />} {name}
        </span>
    );
}

// "Samsung Galaxy A15", "Apple iPhone 16 / 15 / 15 Pro / 14 Pro", "Tecno KI7"…
function phoneName(d) {
    if (!d.model) return d.brand === "Android (model hidden)" ? "Android phone (model hidden by the browser)" : d.brand;
    if (d.brand === "Apple iPhone") return `Apple ${d.model}`;
    if (d.brand === "Other Android") return d.model;
    return `${d.brand.replace(/^Google Pixel$/, "Google")} ${d.model}`;
}

function DeviceRow({ d }) {
    const Icon = d.kind === "Tablet" ? Tablet : d.kind === "Computer" || /PC|Mac|Chromebook/.test(d.brand) ? Monitor : Smartphone;
    const code = d.code && d.code !== d.model ? d.code : d.code && d.brand !== "Apple iPhone" && !/\s/.test(d.code) ? d.code : "";
    const lookup = d.code || (d.brand.startsWith("Apple") ? "" : d.model);
    return (
        <li className="usr-device">
            <Icon size={16} />
            <div>
                <b>{phoneName(d)}</b>
                <small>
                    {[code && `Model code ${code}`, d.osVersion || d.os, d.browser, d.method && `signed in with ${METHOD(d.method)}`].filter(Boolean).join(" · ")}
                </small>
                {d.brand === "Apple iPhone" && d.model && <small className="usr-hint">iPhones don't reveal their exact model; these share the same screen.</small>}
                {d.last && <small className="usr-hint">Last used {when(d.last)}</small>}
            </div>
            {lookup && <a className="usr-lookup" href={`https://www.google.com/search?q=${encodeURIComponent(`${d.brand === "Other Android" ? "" : d.brand} ${lookup} phone`.trim())}`} target="_blank" rel="noopener noreferrer" aria-label={`Look up ${lookup}`}><Search size={13} /></a>}
        </li>
    );
}

export function SignupItem({ user: u, isNew }) {
    const methods = (u.methods?.length ? u.methods : [u.provider]).filter(Boolean);
    return (
        <li className={`usr-item ${isNew ? "new" : ""}`}>
            <div className="admin-item-top">
                <span className="admin-mood">{u.name || "No name"}</span>
                {isNew && <span className="admin-new">NEW</span>}
                <span className="admin-date">Joined {when(u.at)}</span>
            </div>
            <p className="admin-meta">{u.email || "No email shared"}{u.phone && <> · {u.phone}</>}</p>
            <div className="usr-methods">
                <span className="usr-label">SIGNS IN WITH</span>
                {methods.map(m => <MethodBadge key={m} method={m} />)}
            </div>
            {u.lastAt && <p className="admin-meta">Last signed in {when(u.lastAt)}{u.lastMethod ? ` with ${METHOD(u.lastMethod)}` : ""}{u.visits > 1 ? ` · ${u.visits} visits signed in` : ""}</p>}
            {u.devices?.length > 0 && (
                <>
                    <span className="usr-label">{u.devices.length === 1 ? "PHONE" : `PHONES AND DEVICES (${u.devices.length})`}</span>
                    <ul className="usr-devices">{u.devices.map((d, i) => <DeviceRow key={i} d={d} />)}</ul>
                </>
            )}
            {(u.email || u.phone) && (
                <div className="admin-actions">
                    {u.email && <a href={`mailto:${u.email}`}><Mail size={14} /> Email</a>}
                    {u.phone && <a href={`tel:${u.phone}`}><Phone size={14} /> Call</a>}
                </div>
            )}
        </li>
    );
}
