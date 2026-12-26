import React from "react";
import { ArrowLeft } from "lucide-react";

const UPDATED = "26 December 2026";

// The shop's privacy policy (opened from the menu, the footer and the account page: #privacy).
export default function PrivacyPage({ contact, onClose }) {
    return (
        <div className="acct-page privacy-page" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
            <div className="acct-bar">
                <button className="acct-back" onClick={onClose} aria-label="Close privacy policy"><ArrowLeft size={22} /></button>
                <h2 id="privacy-title">PRIVACY POLICY</h2>
            </div>
            <div className="acct-body privacy-body">
                <p className="privacy-updated">Last updated {UPDATED}</p>
                <p className="privacy-lead">
                    AMBERQUILL is a clothing shop in Accra, Ghana. This page explains what information the AMBERQUILL website and app
                    collect, why, who helps us store it, and the choices you have. We keep it short and plain.
                </p>

                <h3>1. What we collect</h3>
                <h4>If you create an account</h4>
                <ul>
                    <li>Your <b>name</b> and <b>email address</b>, and whether you signed up with Google or with email and a password.</li>
                    <li>Your <b>profile picture</b>, if you add one. It's shrunk to a small square on your phone before it's uploaded. If you sign in with Google, we show your Google picture until you change it.</li>
                    <li>We never see or store your password. Sign-in is handled by Google Firebase.</li>
                </ul>
                <h4>When you place an order</h4>
                <ul>
                    <li>The delivery details you type at checkout (name, phone number, address, area and notes) are put into a WhatsApp message that you send to us yourself. We use them only to confirm, deliver and support your order.</li>
                    <li>A copy of your order is kept <b>on your own phone</b> under My orders, so you can resend it or order again. It isn't stored on our servers.</li>
                    <li>Payment is made outside this website, through GhanaPay or mobile money. We never ask for or store card or wallet PINs.</li>
                </ul>
                <h4>Reviews and feedback</h4>
                <ul>
                    <li><b>Reviews</b> show the name you type, your star rating and your words publicly on the product page. If you're signed in, the review is also linked to your account so you can find or delete it later.</li>
                    <li><b>Feedback</b> (and any contact details you choose to add) is seen only by the AMBERQUILL team.</li>
                </ul>
                <h4>Kept only on your device</h4>
                <ul>
                    <li>Your cart, saved items, recently viewed pieces, browsing history, recent searches, light or dark mode and My orders are stored in your browser. You can clear them from History and My orders, or by clearing the site's data in your browser.</li>
                </ul>

                <h3>2. Why we use it</h3>
                <ul>
                    <li>To let you sign in, place orders and see your account.</li>
                    <li>To deliver your orders and reply to your messages.</li>
                    <li>To show reviews to other shoppers.</li>
                    <li>To see which pieces are popular, fix problems and make the shop better.</li>
                    <li>To keep the shop safe from spam, bots and fake orders.</li>
                </ul>
                <p>We don't sell your information, and we don't use it for advertising.</p>

                <h3>3. How long we keep it</h3>
                <ul>
                    <li>Account details and profile pictures: until you ask us to delete your account.</li>
                    <li>Reviews: until you delete them (from your account page) or ask us to.</li>
                    <li>Feedback: as long as it helps us improve, and you can ask us to delete it.</li>
                </ul>

                <h3>4. Your choices and rights</h3>
                <ul>
                    <li>You can browse the whole shop without an account. An account is only needed to place an order.</li>
                    <li>You can change or remove your profile picture and delete your reviews on your account page.</li>
                    <li>You can ask us for a copy of the information we hold about you, or ask us to correct or delete it, including your whole account. Just contact us below.</li>
                    <li>You have rights under Ghana's Data Protection Act, 2012 (Act 843). If you're unhappy with how we handle your information, you can also contact Ghana's Data Protection Commission.</li>
                </ul>

                <h3>5. Children</h3>
                <p>The shop is meant for people aged 13 and over. If you're younger, please ask a parent or guardian to order for you.</p>

                <h3>6. Keeping it safe</h3>
                <p>The website uses a secure connection (HTTPS). Only the AMBERQUILL owner can open the dashboard, using a private passcode. No system is perfect, but we take care to protect your information.</p>

                <h3>7. Changes</h3>
                <p>If we change this policy, we'll update it here and change the date at the top.</p>

                <h3>8. Contact us</h3>
                <p>For any question or request about your information:</p>
                <ul className="privacy-contact">
                    <li>Email: <a href={`mailto:${contact.email}?subject=${encodeURIComponent("Privacy request")}`}>{contact.email}</a></li>
                    <li>WhatsApp: <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent("Hi AMBERQUILL, I have a privacy question.")}`} target="_blank" rel="noopener noreferrer">chat with us</a></li>
                    <li>AMBERQUILL, Accra, Ghana</li>
                </ul>
            </div>
        </div>
    );
}
