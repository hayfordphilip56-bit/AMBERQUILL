import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, Mail } from "lucide-react";
import { t, getLang } from "./i18n.jsx";
import { deviceInfo } from "./track.js";

// Customer accounts, run by Firebase Authentication (free).
// Turned on by the VITE_FIREBASE_* settings in Vercel → Settings → Environment Variables.
// Without them the shop works as before: anyone can order without an account.
const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
};
export const accountsOn = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

// Firebase is only downloaded when accounts are switched on, and after the page has loaded.
let loading = null;
function loadFirebase() {
    if (!loading) {
        loading = Promise.all([import("firebase/app"), import("firebase/auth")]).then(([app, auth]) => {
            const instance = auth.getAuth(app.initializeApp(config));
            instance.useDeviceLanguage();
            // For testing on a computer only, never set on the live site.
            if (import.meta.env.VITE_FIREBASE_EMULATOR) auth.connectAuthEmulator(instance, import.meta.env.VITE_FIREBASE_EMULATOR, { disableWarnings: true });
            return { auth: instance, fb: auth };
        });
    }
    return loading;
}

const SENT = "amberquill-signup-sent";
// While an email account is being created its name isn't saved yet, so wait before recording it.
let creating = false;
const listeners = new Set();
const toUser = u => (u ? {
    uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "", provider: providerName(u),
    ownPhoto: /\/api\/avatar\?/.test(u.photoURL || "")
} : null);

// Tell the shop's database about the account (once per visit), so the owner dashboard can count sign-ups
// and see how each customer signs in and on which phones.
async function recordSignup(user, fresh = false) {
    try {
        if (sessionStorage.getItem(SENT) === user.uid) return;
        const token = await user.getIdToken(fresh);
        const res = await fetch("/api/signup", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify(await deviceInfo())
        });
        if (res.ok) sessionStorage.setItem(SENT, user.uid);
    } catch {
        // Offline or not set up yet: it will try again next visit.
    }
}

const providerName = user => {
    const id = user?.providerData?.[0]?.providerId || "";
    return id.includes("google") ? "Google" : "Email";
};

// The signed-in customer's sign-in token, for shop requests that need to know who they are
// (their reviews, their profile picture). null when nobody is signed in.
export async function accountToken() {
    if (!accountsOn) return null;
    try {
        const { auth } = await loadFirebase();
        return (await auth.currentUser?.getIdToken()) || null;
    } catch {
        return null;
    }
}

// The signed-in customer's name, if any (to fill in forms).
export async function accountName() {
    if (!accountsOn) return "";
    try { return (await loadFirebase()).auth.currentUser?.displayName || ""; } catch { return ""; }
}

// Shrink a photo on the phone to a 320 × 320 square JPEG before uploading it.
function squareJpeg(file, size = 320) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = size;
            canvas.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(t("That file isn't a picture we can open. Try a JPG or PNG photo."))); };
        img.src = url;
    });
}

export async function uploadProfilePicture(file) {
    if (!file?.type?.startsWith("image/")) throw new Error(t("Please choose a photo."));
    const image = await squareJpeg(file);
    const { auth, fb } = await loadFirebase();
    const user = auth.currentUser;
    if (!user) throw new Error(t("Please sign in first."));
    const res = await fetch("/api/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ image })
    });
    if (!res.ok) throw new Error(t("Couldn't save your picture. Please check your internet and try again."));
    const { url } = await res.json();
    await fb.updateProfile(user, { photoURL: location.origin + url });
    listeners.forEach(fn => fn());
}

export async function removeProfilePicture() {
    const { auth, fb } = await loadFirebase();
    const user = auth.currentUser;
    if (!user) return;
    await fetch("/api/avatar", { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } }).catch(() => {});
    // Google accounts go back to their Google picture.
    const google = user.providerData.find(p => p.providerId === "google.com")?.photoURL || "";
    await fb.updateProfile(user, { photoURL: google || "" });
    listeners.forEach(fn => fn());
}

export function useAccount() {
    const [user, setUser] = useState(null);
    const [ready, setReady] = useState(!accountsOn);

    useEffect(() => {
        if (!accountsOn) return;
        let stop = () => {};
        const start = () => loadFirebase().then(({ auth, fb }) => {
            fb.getRedirectResult(auth).catch(() => {});
            stop = fb.onAuthStateChanged(auth, u => {
                setUser(toUser(u));
                setReady(true);
                if (u && !creating) recordSignup(u);
            });
            const refresh = () => setUser(toUser(auth.currentUser));
            listeners.add(refresh);
            const stopAuth = stop;
            stop = () => { stopAuth(); listeners.delete(refresh); };
        }).catch(() => setReady(true));
        // Wait for the page to finish loading so Firebase never slows down the first view.
        if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
        return () => stop();
    }, []);

    const signOut = useCallback(async () => {
        const { auth, fb } = await loadFirebase();
        await fb.signOut(auth);
    }, []);

    return { enabled: accountsOn, ready, user, signOut };
}

// Friendly words for Firebase's error codes.
function message(err) {
    const code = err?.code || "";
    return t(englishMessage(code));
}

function englishMessage(code) {
    if (code.includes("popup-closed") || code.includes("cancelled-popup")) return "";
    if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "That email and password don't match. Try again, or reset your password.";
    if (code.includes("email-already-in-use")) return "There's already an account with this email. Sign in instead.";
    if (code.includes("weak-password")) return "Please use a password of at least 6 characters.";
    if (code.includes("invalid-email")) return "Please check your email address.";
    if (code.includes("too-many-requests")) return "Too many tries. Please wait a minute and try again.";
    if (code.includes("network")) return "No internet connection. Please try again.";
    if (code.includes("account-exists-with-different-credential")) return "This email is already used with another sign-in method. Try your email and password instead.";
    if (code.includes("operation-not-allowed")) return "This sign-in method isn't switched on yet.";
    if (code.includes("api-key") || code.includes("configuration-not-found")) return "Sign-in isn't set up correctly yet. Please try again later.";
    if (code.includes("unauthorized-domain")) return "Sign-in isn't set up for this web address yet.";
    return "Something went wrong. Please try again.";
}

function GoogleMark() {
    return (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
    );
}

// The sign-in / sign-up sheet.
export function SignInPanel({ reason, onClose, onSignedIn }) {
    const [mode, setMode] = useState("signup"); // signup | signin | reset
    const [form, setForm] = useState({ name: "", email: "", password: "" });
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [note, setNote] = useState("");
    const first = useRef(null);
    const update = field => e => setForm({ ...form, [field]: e.target.value });

    useEffect(() => { loadFirebase().catch(() => {}); }, []);

    async function finish(result) {
        if (result?.user) {
            if (form.name.trim() && !result.user.displayName) {
                const { fb } = await loadFirebase();
                await fb.updateProfile(result.user, { displayName: form.name.trim() }).catch(() => {});
                listeners.forEach(fn => fn());
            }
            onSignedIn?.();
        }
    }

    async function withGoogle() {
        setError(""); setBusy("google");
        try {
            const { auth, fb } = await loadFirebase();
            auth.languageCode = getLang(); // Google's sign-in page in the shop's language
            const provider = new fb.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: "select_account" });
            try {
                await finish(await fb.signInWithPopup(auth, provider));
            } catch (err) {
                // Some phones block pop-ups: go to the sign-in page and come back instead.
                if (String(err?.code).includes("popup-blocked")) return fb.signInWithRedirect(auth, provider);
                throw err;
            }
        } catch (err) {
            setError(message(err));
        } finally {
            setBusy("");
        }
    }

    async function submit(e) {
        e.preventDefault();
        setError(""); setNote("");
        const email = form.email.trim();
        if (!/^\S+@\S+\.\S+$/.test(email)) return setError(t("Please enter a valid email address."));
        if (mode === "signup" && !form.name.trim()) return setError(t("Please enter your name."));
        if (mode !== "reset" && form.password.length < 6) return setError(t("Please use a password of at least 6 characters."));
        setBusy("email");
        try {
            const { auth, fb } = await loadFirebase();
            auth.languageCode = getLang(); // password-reset emails in the shop's language
            if (mode === "reset") {
                await fb.sendPasswordResetEmail(auth, email);
                setNote(t("If there's an account for {email}, we've sent a link to reset the password. Check your inbox (and spam).", { email }));
                setMode("signin");
            } else if (mode === "signup") {
                creating = true;
                try {
                    const result = await fb.createUserWithEmailAndPassword(auth, email, form.password);
                    await fb.updateProfile(result.user, { displayName: form.name.trim() }).catch(() => {});
                    listeners.forEach(fn => fn());
                    recordSignup(result.user, true);
                } finally {
                    creating = false;
                }
                onSignedIn?.();
            } else {
                await finish(await fb.signInWithEmailAndPassword(auth, email, form.password));
            }
        } catch (err) {
            setError(message(err));
        } finally {
            setBusy("");
        }
    }

    const switchTo = m => { setMode(m); setError(""); setNote(""); setTimeout(() => first.current?.focus(), 0); };

    return (
        <div className="overlay auth-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="cart-panel auth-panel" role="dialog" aria-labelledby="auth-title">
                <div className="cart-heading">
                    <h2 id="auth-title">{mode === "signin" ? t("SIGN IN") : mode === "reset" ? t("RESET PASSWORD") : t("CREATE ACCOUNT")}</h2>
                    <button onClick={onClose} aria-label={t("Close")}><X /></button>
                </div>

                <p className="auth-reason">{reason || t("Browse freely. An account lets you place orders and keeps your details ready for next time.")}</p>

                {mode !== "reset" && (
                    <>
                        <div className="auth-providers">
                            <button className="auth-provider" onClick={withGoogle} disabled={!!busy}>
                                <GoogleMark /> {busy === "google" ? t("Opening Google…") : t("Continue with Google")}
                            </button>
                        </div>
                        <p className="auth-or"><span>{t("or use your email")}</span></p>
                    </>
                )}

                <form className="auth-form" onSubmit={submit} noValidate>
                    {mode === "signup" && (
                        <label>{t("Your name")}<input ref={first} value={form.name} onChange={update("name")} autoComplete="name" /></label>
                    )}
                    <label>{t("Email")}<input ref={mode === "signup" ? null : first} type="email" value={form.email} onChange={update("email")} autoComplete="email" inputMode="email" /></label>
                    {mode !== "reset" && (
                        <label>{t("Password")}
                            <input type="password" value={form.password} onChange={update("password")}
                                autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={mode === "signup" ? t("At least 6 characters") : ""} />
                        </label>
                    )}
                    {error && <p className="form-error" role="alert">{error}</p>}
                    {note && <p className="auth-note" role="status">{note}</p>}
                    <button className="checkout" type="submit" disabled={!!busy}>
                        <Mail size={16} />
                        {busy === "email" ? t("PLEASE WAIT…") : mode === "signup" ? t("CREATE ACCOUNT") : mode === "signin" ? t("SIGN IN") : t("SEND RESET LINK")}
                    </button>
                </form>

                <div className="auth-switch">
                    {mode === "signup" && <>{t("Already have an account?")} <button onClick={() => switchTo("signin")}>{t("Sign in")}</button></>}
                    {mode === "signin" && <>
                        {t("New here?")} <button onClick={() => switchTo("signup")}>{t("Create an account")}</button>
                        <br /><button onClick={() => switchTo("reset")}>{t("Forgot your password?")}</button>
                    </>}
                    {mode === "reset" && <button onClick={() => switchTo("signin")}>{t("Back to sign in")}</button>}
                </div>
            </div>
        </div>
    );
}
