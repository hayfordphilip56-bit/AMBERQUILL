import React from "react";
import { ArrowLeft } from "lucide-react";
import { isFrench } from "./i18n.jsx";

const UPDATED = "31 December 2026";
const UPDATED_FR = "31 décembre 2026";

// The shop's privacy policy (opened from the menu, the footer and the account page: #privacy).
export default function PrivacyPage({ contact, onClose }) {
    if (isFrench()) return <PrivacyFr contact={contact} onClose={onClose} />;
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
                    <li>When you sign in, the <b>make and model of your phone</b> (for example Samsung Galaxy A15, or the iPhone size), its system version and browser, how you signed in, and when. This helps us make sure the shop works well on the phones our customers use.</li>
                    <li>Your <b>profile picture</b>, if you add one. It's shrunk to a small square on your phone before it's uploaded. If you sign in with Google, we show your Google picture until you change it.</li>
                    <li>We never see or store your password. Sign-in is handled by Google Firebase.</li>
                </ul>
                <h4>When you place an order</h4>
                <ul>
                    <li>The delivery details you type at checkout (name, phone number, email, area and notes) are put into a WhatsApp message that you send to us yourself. We use them only to clarify, deliver and support your order.</li>
                    <li>When you place an order, the order (pieces, sizes, total, payment choice, and your name, phone number, email, area and notes) is also saved in our private order list, so the shop owner is alerted straight away and nothing gets missed. Only the owner can see it, and it is deleted after 6 months at the latest. When the owner confirms your payment, My orders shows it, and if you have switched on notifications, your phone is told too. The owner may email you an order ticket (a summary of your order) at the email address you gave.</li>
                    <li>If you tap <b>Share my delivery location</b> at checkout and allow it on your phone, your <b>exact location at that moment</b> is saved with that order and added to your WhatsApp message, so we can find you. We share it only with the person delivering your order. It's optional, we never follow your location, and it is deleted with the order.</li>
                    <li>A copy of your order is kept <b>on your own phone</b> under My orders, so you can resend it or order again.</li>
                    <li>Payment is made outside this website: you send it yourself to our MTN MoMo or Telecel Cash number, straight from your wallet to ours. We never ask for or store your Mobile Money PIN.</li>
                </ul>
                <h4>When you browse</h4>
                <ul>
                    <li>We count visits, the pieces people open, searches and similar activity under a random number, with the kind of phone or computer used and an <b>approximate city</b> worked out from the internet connection. It isn't your exact location, and we don't store your name with it.</li>
                </ul>
                <h4>Reviews and feedback</h4>
                <ul>
                    <li><b>Reviews</b> show the name you type, your star rating and your words publicly on the product page. If you're signed in, the review is also linked to your account so you can find or delete it later.</li>
                    <li><b>Feedback</b> (and any contact details you choose to add) is seen only by the AMBERQUILL team.</li>
                </ul>
                <h4>Kept only on your device</h4>
                <ul>
                    <li>Your cart, saved items, recently viewed pieces, browsing history, recent searches, light or dark mode, language and My orders are stored in your browser. You can clear them from History and My orders, or by clearing the site's data in your browser.</li>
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
                </ul>

                <h3>5. Keeping it safe</h3>
                <p>The website uses a secure connection (HTTPS). Only the AMBERQUILL owner can open the dashboard, using a private passcode. No system is perfect, but we take care to protect your information.</p>

                <h3>6. Changes</h3>
                <p>If we change this policy, we'll update it here and change the date at the top.</p>

                <h3>7. Contact us</h3>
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

// The same policy in French.
function PrivacyFr({ contact, onClose }) {
    return (
        <div className="acct-page privacy-page" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
            <div className="acct-bar">
                <button className="acct-back" onClick={onClose} aria-label="Fermer la politique de confidentialité"><ArrowLeft size={22} /></button>
                <h2 id="privacy-title">POLITIQUE DE CONFIDENTIALITÉ</h2>
            </div>
            <div className="acct-body privacy-body">
                <p className="privacy-updated">Dernière mise à jour : {UPDATED_FR}</p>
                <p className="privacy-lead">
                    AMBERQUILL est une boutique de vêtements à Accra, au Ghana. Cette page explique quelles informations le site et
                    l'application AMBERQUILL recueillent, pourquoi, et les choix dont vous disposez. Nous la gardons courte et simple.
                </p>

                <h3>1. Ce que nous recueillons</h3>
                <h4>Si vous créez un compte</h4>
                <ul>
                    <li>Votre <b>nom</b> et votre <b>adresse e-mail</b>, et si vous vous êtes inscrit avec Google ou avec un e-mail et un mot de passe.</li>
                    <li>Quand vous vous connectez, la <b>marque et le modèle de votre téléphone</b> (par exemple Samsung Galaxy A15, ou la taille de l'iPhone), sa version du système et son navigateur, la façon dont vous vous êtes connecté, et quand. Cela nous aide à vérifier que la boutique fonctionne bien sur les téléphones de nos clients.</li>
                    <li>Votre <b>photo de profil</b>, si vous en ajoutez une. Elle est réduite en un petit carré sur votre téléphone avant d'être envoyée. Si vous vous connectez avec Google, nous affichons votre photo Google jusqu'à ce que vous la changiez.</li>
                    <li>Nous ne voyons et ne conservons jamais votre mot de passe. La connexion est gérée par Google Firebase.</li>
                </ul>
                <h4>Quand vous passez une commande</h4>
                <ul>
                    <li>Les informations de livraison saisies au paiement (nom, numéro de téléphone, e-mail, quartier et remarques) sont placées dans un message WhatsApp que vous nous envoyez vous-même. Nous les utilisons uniquement pour clarifier, livrer et suivre votre commande.</li>
                    <li>Quand vous passez une commande, celle-ci (articles, tailles, total, moyen de paiement, ainsi que votre nom, numéro de téléphone, e-mail, quartier et remarques) est aussi enregistrée dans notre liste privée de commandes, pour que la boutique soit prévenue tout de suite et que rien ne soit oublié. Seul le propriétaire peut la voir, et elle est supprimée au plus tard au bout de 6 mois. Quand le propriétaire confirme votre paiement, Mes commandes l'affiche, et si vous avez activé les notifications, votre téléphone est aussi prévenu. Le propriétaire peut vous envoyer par e-mail un ticket de commande (un récapitulatif de votre commande) à l'adresse indiquée.</li>
                    <li>Si vous touchez <b>Partager mon lieu de livraison</b> au paiement et l'autorisez sur votre téléphone, votre <b>position exacte à ce moment-là</b> est enregistrée avec cette commande et ajoutée à votre message WhatsApp, pour que nous puissions vous trouver. Nous ne la partageons qu'avec la personne qui livre votre commande. C'est facultatif, nous ne suivons jamais votre position, et elle est supprimée avec la commande.</li>
                    <li>Une copie de votre commande est conservée <b>sur votre propre téléphone</b> dans Mes commandes, pour que vous puissiez la renvoyer ou commander à nouveau.</li>
                    <li>Le paiement se fait en dehors de ce site : vous l'envoyez vous-même à notre numéro MTN MoMo ou Telecel Cash, directement de votre portefeuille au nôtre. Nous ne demandons et ne conservons jamais votre code Mobile Money.</li>
                </ul>
                <h4>Quand vous parcourez la boutique</h4>
                <ul>
                    <li>Nous comptons les visites, les articles consultés, les recherches et les activités similaires sous un numéro aléatoire, avec le type de téléphone ou d'ordinateur utilisé et une <b>ville approximative</b> déduite de la connexion internet. Ce n'est pas votre position exacte, et nous n'y associons pas votre nom.</li>
                </ul>
                <h4>Avis et commentaires</h4>
                <ul>
                    <li>Les <b>avis</b> affichent publiquement sur la page du produit le nom que vous saisissez, votre note et votre texte. Si vous êtes connecté, l'avis est aussi lié à votre compte pour que vous puissiez le retrouver ou le supprimer plus tard.</li>
                    <li>Les <b>commentaires</b> (et les coordonnées que vous choisissez d'ajouter) ne sont vus que par l'équipe AMBERQUILL.</li>
                </ul>
                <h4>Conservé uniquement sur votre appareil</h4>
                <ul>
                    <li>Votre panier, vos favoris, les articles vus récemment, votre historique, vos recherches récentes, le mode clair ou sombre, la langue et Mes commandes sont enregistrés dans votre navigateur. Vous pouvez les effacer depuis Historique et Mes commandes, ou en effaçant les données du site dans votre navigateur.</li>
                </ul>

                <h3>2. Pourquoi nous les utilisons</h3>
                <ul>
                    <li>Pour vous permettre de vous connecter, de commander et de voir votre compte.</li>
                    <li>Pour livrer vos commandes et répondre à vos messages.</li>
                    <li>Pour montrer les avis aux autres clients.</li>
                    <li>Pour voir quels articles plaisent, corriger les problèmes et améliorer la boutique.</li>
                    <li>Pour protéger la boutique du spam, des robots et des fausses commandes.</li>
                </ul>
                <p>Nous ne vendons pas vos informations et ne les utilisons pas pour de la publicité.</p>

                <h3>3. Combien de temps nous les gardons</h3>
                <ul>
                    <li>Informations du compte et photos de profil : jusqu'à ce que vous nous demandiez de supprimer votre compte.</li>
                    <li>Avis : jusqu'à ce que vous les supprimiez (depuis votre compte) ou que vous nous le demandiez.</li>
                    <li>Commentaires : tant qu'ils nous aident à nous améliorer, et vous pouvez nous demander de les supprimer.</li>
                </ul>

                <h3>4. Vos choix et vos droits</h3>
                <ul>
                    <li>Vous pouvez parcourir toute la boutique sans compte. Un compte n'est nécessaire que pour commander.</li>
                    <li>Vous pouvez changer ou retirer votre photo de profil et supprimer vos avis depuis votre compte.</li>
                    <li>Vous pouvez nous demander une copie des informations que nous détenons sur vous, ou nous demander de les corriger ou de les supprimer, y compris votre compte entier. Contactez-nous simplement ci-dessous.</li>
                </ul>

                <h3>5. Sécurité</h3>
                <p>Le site utilise une connexion sécurisée (HTTPS). Seul le propriétaire d'AMBERQUILL peut ouvrir le tableau de bord, avec un code privé. Aucun système n'est parfait, mais nous prenons soin de protéger vos informations.</p>

                <h3>6. Modifications</h3>
                <p>Si nous modifions cette politique, nous la mettrons à jour ici et changerons la date en haut de la page.</p>

                <h3>7. Nous contacter</h3>
                <p>Pour toute question ou demande concernant vos informations :</p>
                <ul className="privacy-contact">
                    <li>E-mail : <a href={`mailto:${contact.email}?subject=${encodeURIComponent("Demande de confidentialité")}`}>{contact.email}</a></li>
                    <li>WhatsApp : <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent("Bonjour AMBERQUILL, j'ai une question sur la confidentialité.")}`} target="_blank" rel="noopener noreferrer">discutez avec nous</a></li>
                    <li>AMBERQUILL, Accra, Ghana</li>
                </ul>
            </div>
        </div>
    );
}
